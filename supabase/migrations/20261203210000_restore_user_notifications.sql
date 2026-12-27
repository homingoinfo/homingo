CREATE TABLE IF NOT EXISTS public.user_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  data jsonb DEFAULT '{}'::jsonb,
  is_read boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own notifications" ON public.user_notifications;
CREATE POLICY "Users can view their own notifications"
ON public.user_notifications
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own notifications" ON public.user_notifications;
CREATE POLICY "Users can update their own notifications"
ON public.user_notifications
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "System can insert notifications" ON public.user_notifications;
CREATE POLICY "System can insert notifications"
ON public.user_notifications
FOR INSERT
TO authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "Users can delete their own notifications" ON public.user_notifications;
CREATE POLICY "Users can delete their own notifications"
ON public.user_notifications
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can view all notifications" ON public.user_notifications;
CREATE POLICY "Admins can view all notifications"
ON public.user_notifications
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

DROP POLICY IF EXISTS "Admins can delete any notification" ON public.user_notifications;
CREATE POLICY "Admins can delete any notification"
ON public.user_notifications
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

DROP POLICY IF EXISTS "Admins can update any notification" ON public.user_notifications;
CREATE POLICY "Admins can update any notification"
ON public.user_notifications
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com')
WITH CHECK (public.has_role(auth.uid(), 'admin') OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

REVOKE ALL ON public.user_notifications FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_notifications TO authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1
       FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'user_notifications'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.user_notifications;
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';
