CREATE OR REPLACE FUNCTION public.switch_user_role(new_role text)
RETURNS public.app_role
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  resolved_role public.app_role;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF new_role NOT IN ('tenant', 'broker') THEN
    RAISE EXCEPTION 'Invalid role';
  END IF;

  resolved_role := new_role::public.app_role;

  DELETE FROM public.user_roles
  WHERE user_id = auth.uid()
    AND role IN ('tenant', 'broker', 'agent');

  INSERT INTO public.user_roles (user_id, role)
  VALUES (auth.uid(), resolved_role);

  RETURN resolved_role;
END;
$$;

REVOKE ALL ON FUNCTION public.switch_user_role(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.switch_user_role(text) TO authenticated;
