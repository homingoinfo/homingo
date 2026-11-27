
-- Admin can delete any notification
CREATE POLICY "Admins can delete any notification" ON public.user_notifications
FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can update any notification (for editing)
CREATE POLICY "Admins can update any notification" ON public.user_notifications
FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
