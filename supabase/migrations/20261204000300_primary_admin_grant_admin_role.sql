CREATE OR REPLACE FUNCTION public.grant_admin_role(_email text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller_email text := lower(COALESCE(auth.jwt() ->> 'email', ''));
  v_target_email text := lower(trim(_email));
  v_target_user_id uuid;
  v_target_role_id uuid;
  v_admin_count integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to grant admin access.';
  END IF;

  IF v_caller_email <> 'matakechannappa9611@gmail.com' THEN
    RAISE EXCEPTION 'Only the primary admin can grant admin access.';
  END IF;

  IF v_target_email = '' OR position('@' IN v_target_email) < 2 THEN
    RAISE EXCEPTION 'Enter a valid user email.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('public.grant_admin_role', 0));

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
    RETURN format('%s already has admin access.', v_target_email);
  END IF;

  SELECT count(*)::integer
  INTO v_admin_count
  FROM public.user_roles
  WHERE role = 'admin'::public.app_role;

  IF v_admin_count >= 5 THEN
    RAISE EXCEPTION 'Maximum 5 admins allowed. Remove an existing admin first.';
  END IF;

  SELECT id
  INTO v_target_role_id
  FROM public.user_roles
  WHERE user_id = v_target_user_id
    AND role <> 'admin'::public.app_role
  ORDER BY created_at
  LIMIT 1
  FOR UPDATE;

  IF v_target_role_id IS NULL THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (v_target_user_id, 'admin'::public.app_role);
  ELSE
    UPDATE public.user_roles
    SET role = 'admin'::public.app_role
    WHERE id = v_target_role_id;
  END IF;

  RETURN format('Admin access granted to %s.', v_target_email);
END;
$$;

REVOKE ALL ON FUNCTION public.grant_admin_role(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grant_admin_role(text) TO authenticated;

NOTIFY pgrst, 'reload schema';
