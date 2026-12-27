
-- Allow users to delete their own notifications
CREATE POLICY "Users can delete their own notifications"
  ON public.user_notifications FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Allow admins to view all notifications (for sent history)
CREATE POLICY "Admins can view all notifications"
  ON public.user_notifications FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
