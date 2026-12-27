CREATE POLICY "Primary admin can view all property alerts"
ON public.property_alerts
FOR SELECT
TO authenticated
USING (lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');
