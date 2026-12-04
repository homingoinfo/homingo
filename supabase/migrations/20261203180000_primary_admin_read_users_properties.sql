CREATE POLICY "Primary admin can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

CREATE POLICY "Primary admin can view all properties"
ON public.properties
FOR SELECT
TO authenticated
USING (lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');
