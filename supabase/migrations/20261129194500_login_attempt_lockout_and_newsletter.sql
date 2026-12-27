CREATE TABLE IF NOT EXISTS public.password_login_attempts (
  email_key text NOT NULL,
  ip_key text NOT NULL,
  failed_attempts smallint NOT NULL DEFAULT 0 CHECK (failed_attempts BETWEEN 0 AND 3),
  window_started_at timestamptz NOT NULL DEFAULT now(),
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (email_key, ip_key)
);

CREATE INDEX IF NOT EXISTS password_login_attempts_updated_at_idx
ON public.password_login_attempts (updated_at);

ALTER TABLE public.password_login_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.password_login_attempts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.password_login_attempts TO service_role;

CREATE OR REPLACE FUNCTION public.password_login_lockout_until(
  p_email_key text,
  p_ip_key text
)
RETURNS timestamptz
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT locked_until
  FROM public.password_login_attempts
  WHERE email_key = p_email_key
    AND ip_key = p_ip_key
    AND locked_until > now()
$$;

CREATE OR REPLACE FUNCTION public.record_password_login_failure(
  p_email_key text,
  p_ip_key text
)
RETURNS TABLE (remaining_attempts integer, lockout_until timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := clock_timestamp();
  v_existing public.password_login_attempts%ROWTYPE;
  v_attempts smallint;
  v_window_started_at timestamptz;
  v_locked_until timestamptz;
BEGIN
  INSERT INTO public.password_login_attempts (email_key, ip_key)
  VALUES (p_email_key, p_ip_key)
  ON CONFLICT (email_key, ip_key) DO NOTHING;

  SELECT *
  INTO v_existing
  FROM public.password_login_attempts
  WHERE email_key = p_email_key
    AND ip_key = p_ip_key
  FOR UPDATE;

  IF v_existing.locked_until > v_now THEN
    RETURN QUERY SELECT 0, v_existing.locked_until;
    RETURN;
  END IF;

  IF v_existing.locked_until IS NOT NULL
     OR v_existing.window_started_at <= v_now - interval '10 minutes' THEN
    v_attempts := 1;
    v_window_started_at := v_now;
  ELSE
    v_attempts := v_existing.failed_attempts + 1;
    v_window_started_at := v_existing.window_started_at;
  END IF;

  v_locked_until := CASE
    WHEN v_attempts >= 3 THEN v_now + interval '10 minutes'
    ELSE NULL
  END;

  UPDATE public.password_login_attempts
  SET failed_attempts = v_attempts,
      window_started_at = v_window_started_at,
      locked_until = v_locked_until,
      updated_at = v_now
  WHERE email_key = p_email_key
    AND ip_key = p_ip_key;

  DELETE FROM public.password_login_attempts
  WHERE updated_at < v_now - interval '1 day';

  RETURN QUERY SELECT GREATEST(0, 3 - v_attempts), v_locked_until;
END;
$$;

CREATE OR REPLACE FUNCTION public.clear_password_login_failures(
  p_email_key text,
  p_ip_key text
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.password_login_attempts
  WHERE email_key = p_email_key
    AND ip_key = p_ip_key
$$;

REVOKE ALL ON FUNCTION public.password_login_lockout_until(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_password_login_failure(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.clear_password_login_failures(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.password_login_lockout_until(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_password_login_failure(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.clear_password_login_failures(text, text) TO service_role;

CREATE TABLE IF NOT EXISTS public.email_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  subscribed_at timestamptz NOT NULL DEFAULT now(),
  is_active boolean NOT NULL DEFAULT true
);

ALTER TABLE public.email_subscribers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can subscribe" ON public.email_subscribers;
CREATE POLICY "Anyone can subscribe"
ON public.email_subscribers
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Authenticated users can view subscribers" ON public.email_subscribers;
DROP POLICY IF EXISTS "Admins can view email subscribers" ON public.email_subscribers;
CREATE POLICY "Admins can view email subscribers"
ON public.email_subscribers
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT INSERT ON public.email_subscribers TO anon, authenticated;
GRANT SELECT ON public.email_subscribers TO authenticated;
