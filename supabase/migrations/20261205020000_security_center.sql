CREATE TABLE IF NOT EXISTS public.security_center_scans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scanned_at timestamptz NOT NULL DEFAULT now(),
  initiated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status text NOT NULL CHECK (status IN ('passed', 'failed', 'pending')),
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  checks jsonb NOT NULL DEFAULT '[]'::jsonb
);

CREATE INDEX IF NOT EXISTS security_center_scans_scanned_at_idx
  ON public.security_center_scans (scanned_at DESC);

CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  target_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS security_audit_logs_created_at_idx
  ON public.security_audit_logs (created_at DESC);

ALTER TABLE public.security_center_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.security_center_scans, public.security_audit_logs FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.security_center_is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR lower(coalesce(auth.jwt() ->> 'email', '')) = 'matakechannappa9611@gmail.com'
    );
$$;

REVOKE ALL ON FUNCTION public.security_center_is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.security_center_is_admin() TO authenticated;

CREATE POLICY "Security center admins can read scans"
ON public.security_center_scans
FOR SELECT
TO authenticated
USING (public.security_center_is_admin());

CREATE POLICY "Security center admins can read audit logs"
ON public.security_audit_logs
FOR SELECT
TO authenticated
USING (public.security_center_is_admin());

GRANT SELECT ON public.security_center_scans, public.security_audit_logs TO authenticated;

CREATE OR REPLACE FUNCTION public.prevent_security_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'Security audit log records are immutable';
END;
$$;

CREATE TRIGGER prevent_security_audit_log_update_or_delete
BEFORE UPDATE OR DELETE ON public.security_audit_logs
FOR EACH ROW
EXECUTE FUNCTION public.prevent_security_audit_log_mutation();

REVOKE ALL ON FUNCTION public.prevent_security_audit_log_mutation() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.audit_security_center_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  old_row jsonb := CASE WHEN TG_OP = 'INSERT' THEN '{}'::jsonb ELSE to_jsonb(OLD) END;
  new_row jsonb := CASE WHEN TG_OP = 'DELETE' THEN '{}'::jsonb ELSE to_jsonb(NEW) END;
BEGIN
  IF TG_TABLE_NAME = 'user_roles' THEN
    IF TG_OP = 'UPDATE' AND old_row ->> 'role' IS NOT DISTINCT FROM new_row ->> 'role' THEN
      RETURN NEW;
    END IF;

    INSERT INTO public.security_audit_logs (event_type, actor_id, target_id, metadata)
    VALUES (
      'role_permission_change',
      auth.uid(),
      coalesce(new_row ->> 'user_id', old_row ->> 'user_id'),
      jsonb_build_object(
        'previous_role', old_row ->> 'role',
        'new_role', new_row ->> 'role'
      )
    );
  ELSIF TG_TABLE_NAME = 'properties' AND TG_OP = 'UPDATE' THEN
    IF old_row ->> 'status' IS DISTINCT FROM new_row ->> 'status'
       OR old_row ->> 'is_hidden' IS DISTINCT FROM new_row ->> 'is_hidden' THEN
      INSERT INTO public.security_audit_logs (event_type, actor_id, target_id, metadata)
      VALUES (
        'property_moderation',
        auth.uid(),
        new_row ->> 'id',
        jsonb_build_object(
          'previous_status', old_row ->> 'status',
          'new_status', new_row ->> 'status',
          'previous_hidden', old_row ->> 'is_hidden',
          'new_hidden', new_row ->> 'is_hidden'
        )
      );
    END IF;
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.audit_security_center_changes() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF to_regclass('public.user_roles') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM pg_trigger
       WHERE tgname = 'audit_security_center_role_changes'
         AND tgrelid = 'public.user_roles'::regclass
         AND NOT tgisinternal
     ) THEN
    EXECUTE 'CREATE TRIGGER audit_security_center_role_changes
      AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
      FOR EACH ROW EXECUTE FUNCTION public.audit_security_center_changes()';
  END IF;

  IF to_regclass('public.properties') IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM pg_trigger
       WHERE tgname = 'audit_security_center_property_moderation'
         AND tgrelid = 'public.properties'::regclass
         AND NOT tgisinternal
     ) THEN
    EXECUTE 'CREATE TRIGGER audit_security_center_property_moderation
      AFTER UPDATE ON public.properties
      FOR EACH ROW EXECUTE FUNCTION public.audit_security_center_changes()';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.run_security_center_scan()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  checked_at timestamptz := clock_timestamp();
  scan_id uuid := gen_random_uuid();
  checks jsonb;
  roles jsonb := '[]'::jsonb;
  auth_metrics jsonb;
  storage_status jsonb;
  summary jsonb;
  scan_status text;
BEGIN
  IF NOT public.security_center_is_admin() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', 'table-' || inventory.table_name,
    'component', inventory.table_name,
    'title', inventory.display_name,
    'area', 'Database Security',
    'severity', CASE
      WHEN inventory.table_exists AND NOT inventory.rls_enabled THEN 'high'
      WHEN NOT inventory.table_exists THEN 'medium'
      ELSE inventory.severity
    END,
    'status', CASE
      WHEN NOT inventory.table_exists OR NOT inventory.rls_enabled THEN 'failed'
      WHEN inventory.restricted AND inventory.anon_write_granted THEN 'failed'
      ELSE 'passed'
    END,
    'description', CASE
      WHEN NOT inventory.table_exists THEN 'Required table is not present in the live database.'
      WHEN NOT inventory.rls_enabled THEN 'Row-level security is disabled for this table.'
      WHEN inventory.restricted AND inventory.anon_write_granted THEN 'Anonymous write privileges are present on a restricted table.'
      ELSE 'RLS is enabled. Review the listed policies to confirm they match the intended access model.'
    END,
    'rls_enabled', inventory.rls_enabled,
    'policy_count', inventory.policy_count,
    'anonymous_privileges', inventory.anonymous_privileges,
    'policies', inventory.policies
  ) ORDER BY inventory.table_name), '[]'::jsonb)
  INTO checks
  FROM (
    SELECT expected.table_name,
      expected.display_name,
      expected.severity,
      expected.restricted,
      (c.oid IS NOT NULL) AS table_exists,
      coalesce(c.relrowsecurity, false) AS rls_enabled,
      CASE WHEN c.oid IS NULL THEN false ELSE
        has_table_privilege('anon', c.oid, 'INSERT')
        OR has_table_privilege('anon', c.oid, 'UPDATE')
        OR has_table_privilege('anon', c.oid, 'DELETE')
      END AS anon_write_granted,
      jsonb_build_object(
        'select', CASE WHEN c.oid IS NULL THEN false ELSE has_table_privilege('anon', c.oid, 'SELECT') END,
        'insert', CASE WHEN c.oid IS NULL THEN false ELSE has_table_privilege('anon', c.oid, 'INSERT') END,
        'update', CASE WHEN c.oid IS NULL THEN false ELSE has_table_privilege('anon', c.oid, 'UPDATE') END,
        'delete', CASE WHEN c.oid IS NULL THEN false ELSE has_table_privilege('anon', c.oid, 'DELETE') END
      ) AS anonymous_privileges,
      (SELECT count(*) FROM pg_policies p
       WHERE p.schemaname = 'public' AND p.tablename = expected.table_name) AS policy_count,
      (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'name', p.policyname,
        'command', p.cmd,
        'roles', p.roles
      ) ORDER BY p.policyname), '[]'::jsonb)
       FROM pg_policies p
       WHERE p.schemaname = 'public' AND p.tablename = expected.table_name) AS policies
    FROM (VALUES
      ('profiles', 'User profiles', 'high', true),
      ('user_roles', 'User roles', 'high', true),
      ('otp_codes', 'OTP verification codes', 'medium', true),
      ('password_login_attempts', 'Password login limits', 'medium', true),
      ('email_subscribers', 'Email subscribers', 'medium', true),
      ('property_reports', 'Property reports', 'medium', true),
      ('property_reviews', 'Property reviews', 'low', false),
      ('property_comments', 'Property comments', 'low', false),
      ('properties', 'Property listings', 'low', false)
    ) AS expected(table_name, display_name, severity, restricted)
    LEFT JOIN pg_class c ON c.oid = to_regclass('public.' || expected.table_name)
  ) AS inventory;

  checks := checks || jsonb_build_array(
    jsonb_build_object(
      'id', 'storage-rls',
      'component', 'storage.objects',
      'title', 'Storage access policies',
      'area', 'Database Security',
      'severity', 'high',
      'status', CASE
        WHEN to_regclass('storage.objects') IS NULL THEN 'pending'
        WHEN NOT coalesce((SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('storage.objects')), false) THEN 'failed'
        ELSE 'passed'
      END,
      'description', CASE
        WHEN to_regclass('storage.objects') IS NULL THEN 'Storage metadata is unavailable to this database check.'
        WHEN NOT coalesce((SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('storage.objects')), false) THEN 'Row-level security is disabled on storage objects.'
        ELSE 'Storage object RLS is enabled; bucket policies are listed separately.'
      END
    ),
    jsonb_build_object('id', 'external-scanner', 'component', 'External scanner', 'title', 'Vulnerability scanner integration', 'area', 'Vulnerability Management', 'severity', 'unknown', 'status', 'pending', 'description', 'No external vulnerability scanning integration is configured. This run checks database metadata only.'),
    jsonb_build_object('id', 'backup-monitoring', 'component', 'Backup provider', 'title', 'Backup monitoring', 'area', 'Backup & Recovery', 'severity', 'unknown', 'status', 'pending', 'description', 'Backup schedule, retention, and restore tests are not exposed to the application database API.'),
    jsonb_build_object('id', 'auth-login-events', 'component', 'Supabase Auth', 'title', 'Successful login and logout events', 'area', 'Authentication Security', 'severity', 'unknown', 'status', 'pending', 'description', 'Authentication event-log integration is not configured for this application.'),
    jsonb_build_object('id', 'auth-otp-events', 'component', 'OTP service', 'title', 'OTP failure telemetry', 'area', 'Authentication Security', 'severity', 'unknown', 'status', 'pending', 'description', 'OTP failure events are not currently persisted as security audit events.'),
    jsonb_build_object('id', 'session-timeout', 'component', 'Supabase Auth', 'title', 'Admin session timeout control', 'area', 'Security Settings', 'severity', 'unknown', 'status', 'pending', 'description', 'Session timeout is managed in Supabase Auth settings and is not configurable from the application.'),
    jsonb_build_object('id', 'admin-mfa', 'component', 'Supabase Auth', 'title', 'Administrator MFA enforcement', 'area', 'Security Settings', 'severity', 'unknown', 'status', 'pending', 'description', 'Administrator MFA enforcement must be configured and verified in Supabase Auth.'),
    jsonb_build_object('id', 'session-revocation', 'component', 'Supabase Auth', 'title', 'Administrator session revocation', 'area', 'Security Settings', 'severity', 'unknown', 'status', 'pending', 'description', 'No administrative session-revocation control is integrated into the application.')
  );

  IF to_regclass('public.user_roles') IS NOT NULL THEN
    EXECUTE 'SELECT coalesce(jsonb_agg(jsonb_build_object(''role'', role::text, ''count'', user_count) ORDER BY role::text), ''[]''::jsonb) FROM (SELECT role, count(*)::integer AS user_count FROM public.user_roles GROUP BY role) role_counts'
      INTO roles;
  END IF;

  IF to_regclass('public.password_login_attempts') IS NOT NULL THEN
    EXECUTE 'SELECT jsonb_build_object(
      ''rate_limit_table_available'', true,
      ''failed_attempts_24h'', coalesce(sum(failed_attempts) FILTER (WHERE updated_at >= now() - interval ''24 hours''), 0),
      ''active_lockouts'', count(*) FILTER (WHERE locked_until > now())
    ) FROM public.password_login_attempts'
      INTO auth_metrics;
  ELSE
    auth_metrics := jsonb_build_object(
      'rate_limit_table_available', false,
      'failed_attempts_24h', null,
      'active_lockouts', null
    );
  END IF;

  SELECT jsonb_build_object(
    'objects_rls_enabled', coalesce((SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('storage.objects')), false),
    'policy_count', (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'),
    'policies', (SELECT coalesce(jsonb_agg(jsonb_build_object('name', policyname, 'command', cmd, 'roles', roles) ORDER BY policyname), '[]'::jsonb)
                 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'),
    'buckets', (SELECT coalesce(jsonb_agg(jsonb_build_object('name', name, 'public', public) ORDER BY name), '[]'::jsonb)
                FROM storage.buckets)
  )
  INTO storage_status;

  SELECT jsonb_build_object(
    'total_checks', count(*),
    'passed_checks', count(*) FILTER (WHERE item ->> 'status' = 'passed'),
    'failed_checks', count(*) FILTER (WHERE item ->> 'status' = 'failed'),
    'pending_checks', count(*) FILTER (WHERE item ->> 'status' = 'pending'),
    'critical_vulnerabilities', count(*) FILTER (WHERE item ->> 'status' = 'failed' AND item ->> 'severity' = 'critical'),
    'high_risk_vulnerabilities', count(*) FILTER (WHERE item ->> 'status' = 'failed' AND item ->> 'severity' = 'high')
  )
  INTO summary
  FROM jsonb_array_elements(checks) AS check_rows(item);

  scan_status := CASE
    WHEN (summary ->> 'failed_checks')::integer > 0 THEN 'failed'
    WHEN (summary ->> 'pending_checks')::integer > 0 THEN 'pending'
    ELSE 'passed'
  END;

  INSERT INTO public.security_center_scans (id, scanned_at, initiated_by, status, summary, checks)
  VALUES (scan_id, checked_at, auth.uid(), scan_status, summary, checks);

  INSERT INTO public.security_audit_logs (event_type, actor_id, target_id, metadata)
  VALUES ('security_scan_completed', auth.uid(), scan_id::text, summary);

  RETURN jsonb_build_object(
    'scan_id', scan_id,
    'scanned_at', checked_at,
    'status', scan_status,
    'summary', summary,
    'checks', checks,
    'roles', roles,
    'auth_metrics', auth_metrics,
    'storage', storage_status,
    'backup_status', 'unavailable',
    'scanner_status', 'not_integrated'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_security_center_audit_logs()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  logs jsonb;
BEGIN
  IF NOT public.security_center_is_admin() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;

  SELECT coalesce(jsonb_agg(to_jsonb(recent_events) ORDER BY recent_events.created_at DESC), '[]'::jsonb)
  INTO logs
  FROM (
    SELECT id, event_type, actor_id, target_id, metadata, created_at
    FROM public.security_audit_logs
    ORDER BY created_at DESC
    LIMIT 100
  ) AS recent_events;

  RETURN logs;
END;
$$;

REVOKE ALL ON FUNCTION public.run_security_center_scan() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_security_center_audit_logs() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.run_security_center_scan() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_security_center_audit_logs() TO authenticated;

NOTIFY pgrst, 'reload schema';
