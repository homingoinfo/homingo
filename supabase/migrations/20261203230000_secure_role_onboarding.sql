DROP POLICY IF EXISTS "System can insert roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can update their own role" ON public.user_roles;
DROP POLICY IF EXISTS "Users can delete their own role" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can update roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can delete roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can create their own non-admin role" ON public.user_roles;
DROP POLICY IF EXISTS "Users can update their own non-admin role" ON public.user_roles;

CREATE POLICY "Users can create their own non-admin role"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND role IN (
    'tenant'::public.app_role,
    'agent'::public.app_role,
    'broker'::public.app_role
  )
);

CREATE POLICY "Users can update their own non-admin role"
ON public.user_roles
FOR UPDATE
TO authenticated
USING (
  auth.uid() = user_id
  AND role <> 'admin'::public.app_role
)
WITH CHECK (
  auth.uid() = user_id
  AND role IN (
    'tenant'::public.app_role,
    'agent'::public.app_role,
    'broker'::public.app_role
  )
);

CREATE POLICY "Admins can manage roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com'
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com'
);
