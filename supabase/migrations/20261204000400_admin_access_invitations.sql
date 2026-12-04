CREATE TABLE IF NOT EXISTS public.admin_access_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invited_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  invited_email text NOT NULL,
  invited_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS admin_access_invitations_one_pending_per_user
  ON public.admin_access_invitations (invited_user_id)
  WHERE status = 'pending';

ALTER TABLE public.admin_access_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_access_invitations FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.request_admin_access(_email text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller_id uuid := auth.uid();
  v_caller_email text := lower(COALESCE(auth.jwt() ->> 'email', ''));
  v_target_email text := lower(trim(_email));
  v_target_user_id uuid;
  v_invitation_id uuid;
  v_admin_count integer;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Sign in to invite an admin.';
  END IF;

  IF v_caller_email <> 'matakechannappa9611@gmail.com' THEN
    RAISE EXCEPTION 'Only the primary admin can invite admins.';
  END IF;

  IF v_target_email = '' OR position('@' IN v_target_email) < 2 THEN
    RAISE EXCEPTION 'Enter a valid user email.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('public.admin_access_invitations', 0));

  SELECT auth_user.id
  INTO v_target_user_id
  FROM auth.users AS auth_user
  WHERE lower(auth_user.email) = v_target_email
  ORDER BY auth_user.created_at
  LIMIT 1;

  IF v_target_user_id IS NULL THEN
    RAISE EXCEPTION 'No user found with that email. The user must sign up first.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = v_target_user_id
      AND role = 'admin'::public.app_role
  ) THEN
    RAISE EXCEPTION 'This user already has admin access.';
  END IF;

  SELECT count(*)::integer
  INTO v_admin_count
  FROM public.user_roles
  WHERE role = 'admin'::public.app_role;

  IF v_admin_count >= 5 THEN
    RAISE EXCEPTION 'Maximum 5 admins allowed. Remove an existing admin first.';
  END IF;

  SELECT id
  INTO v_invitation_id
  FROM public.admin_access_invitations
  WHERE invited_user_id = v_target_user_id
    AND status = 'pending'
  FOR UPDATE;

  IF v_invitation_id IS NULL THEN
    INSERT INTO public.admin_access_invitations (invited_user_id, invited_email, invited_by)
    VALUES (v_target_user_id, v_target_email, v_caller_id)
    RETURNING id INTO v_invitation_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_notifications
    WHERE user_id = v_target_user_id
      AND data->>'type' = 'admin_access_invitation'
      AND data->>'invitation_id' = v_invitation_id::text
  ) THEN
    INSERT INTO public.user_notifications (user_id, title, body, data)
    VALUES (
      v_target_user_id,
      'Admin access invitation',
      'The Homingo primary admin invited you to become an admin. Accept to enable admin access.',
      jsonb_build_object(
        'type', 'admin_access_invitation',
        'invitation_id', v_invitation_id::text,
        'status', 'pending'
      )
    );
  END IF;

  RETURN v_invitation_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_to_admin_access_invitation(
  _invitation_id uuid,
  _decision text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_invitation public.admin_access_invitations%ROWTYPE;
  v_admin_count integer;
  v_target_role_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to respond to this invitation.';
  END IF;

  IF _decision IS NULL OR _decision NOT IN ('accepted', 'declined') THEN
    RAISE EXCEPTION 'Choose accept or decline.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('public.admin_access_invitations', 0));

  SELECT *
  INTO v_invitation
  FROM public.admin_access_invitations
  WHERE id = _invitation_id
  FOR UPDATE;

  IF NOT FOUND OR v_invitation.invited_user_id <> auth.uid() THEN
    RAISE EXCEPTION 'This admin invitation was not found for your account.';
  END IF;

  IF v_invitation.status <> 'pending' THEN
    RAISE EXCEPTION 'This invitation has already been answered.';
  END IF;

  IF _decision = 'accepted' AND NOT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role = 'admin'::public.app_role
  ) THEN
    SELECT count(*)::integer
    INTO v_admin_count
    FROM public.user_roles
    WHERE role = 'admin'::public.app_role;

    IF v_admin_count >= 5 THEN
      RAISE EXCEPTION 'Maximum 5 admins allowed. The primary admin must remove an existing admin first.';
    END IF;

    SELECT id
    INTO v_target_role_id
    FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role <> 'admin'::public.app_role
    ORDER BY created_at
    LIMIT 1
    FOR UPDATE;

    IF v_target_role_id IS NULL THEN
      INSERT INTO public.user_roles (user_id, role)
      VALUES (auth.uid(), 'admin'::public.app_role);
    ELSE
      UPDATE public.user_roles
      SET role = 'admin'::public.app_role
      WHERE id = v_target_role_id;
    END IF;
  END IF;

  UPDATE public.admin_access_invitations
  SET status = _decision, responded_at = now()
  WHERE id = _invitation_id;

  UPDATE public.user_notifications
  SET data = COALESCE(data, '{}'::jsonb) || jsonb_build_object(
        'status', _decision,
        'responded_at', now()
      ),
      is_read = true
  WHERE user_id = auth.uid()
    AND data->>'type' = 'admin_access_invitation'
    AND data->>'invitation_id' = _invitation_id::text;

  INSERT INTO public.user_notifications (user_id, title, body, data)
  VALUES (
    v_invitation.invited_by,
    CASE
      WHEN _decision = 'accepted' THEN 'Admin invitation accepted'
      ELSE 'Admin invitation declined'
    END,
    format('%s %s your admin invitation.', v_invitation.invited_email, _decision),
    jsonb_build_object(
      'type', 'admin_access_invitation_response',
      'invitation_id', _invitation_id::text,
      'status', _decision
    )
  );

  RETURN _decision;
END;
$$;

CREATE OR REPLACE FUNCTION public.grant_admin_role(_email text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.request_admin_access(_email);
  RETURN format(
    'Admin invitation sent to %s. They must accept before admin access is enabled.',
    lower(trim(_email))
  );
END;
$$;

REVOKE ALL ON FUNCTION public.request_admin_access(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_admin_access(text) TO authenticated;

REVOKE ALL ON FUNCTION public.respond_to_admin_access_invitation(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_admin_access_invitation(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.grant_admin_role(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grant_admin_role(text) TO authenticated;

NOTIFY pgrst, 'reload schema';
