DROP POLICY IF EXISTS "Authenticated users can view subscribers"
ON public.email_subscribers;

CREATE POLICY "Admins can view email subscribers"
ON public.email_subscribers
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

GRANT INSERT ON public.email_subscribers TO anon, authenticated;
GRANT SELECT ON public.email_subscribers TO authenticated;
