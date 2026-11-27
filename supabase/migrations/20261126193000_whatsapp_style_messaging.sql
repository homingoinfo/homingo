ALTER TABLE public.messages
  ADD COLUMN reply_to_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  ADD COLUMN attachment_path text,
  ADD COLUMN attachment_name text,
  ADD COLUMN attachment_mime_type text,
  ADD COLUMN edited_at timestamptz,
  ADD COLUMN deleted_at timestamptz;

CREATE TABLE public.message_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  emoji text NOT NULL CHECK (char_length(emoji) <= 8),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, user_id, emoji)
);

ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, DELETE ON public.message_reactions TO authenticated;

CREATE POLICY "Conversation participants can view message reactions"
  ON public.message_reactions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.messages AS message
      WHERE message.id = message_id
        AND auth.uid() IN (message.sender_id, message.receiver_id)
    )
  );

CREATE POLICY "Conversation participants can add their own reactions"
  ON public.message_reactions
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1
      FROM public.messages AS message
      WHERE message.id = message_id
        AND auth.uid() IN (message.sender_id, message.receiver_id)
    )
  );

CREATE POLICY "Users can remove their own reactions"
  ON public.message_reactions
  FOR DELETE
  USING (auth.uid() = user_id);

ALTER TABLE public.message_reactions REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reactions;

CREATE POLICY "Conversation participants can use private chat presence"
  ON realtime.messages
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.messages AS message
      WHERE realtime.topic() = 'chat:'
          || LEAST(message.sender_id::text, message.receiver_id::text)
          || ':'
          || GREATEST(message.sender_id::text, message.receiver_id::text)
        AND auth.uid() IN (message.sender_id, message.receiver_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.messages AS message
      WHERE realtime.topic() = 'chat:'
          || LEAST(message.sender_id::text, message.receiver_id::text)
          || ':'
          || GREATEST(message.sender_id::text, message.receiver_id::text)
        AND auth.uid() IN (message.sender_id, message.receiver_id)
    )
  );

CREATE OR REPLACE FUNCTION public.edit_own_message(_message_id uuid, _content text)
RETURNS public.messages
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_message public.messages;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to edit a message.';
  END IF;

  IF NULLIF(trim(_content), '') IS NULL OR char_length(trim(_content)) > 4000 THEN
    RAISE EXCEPTION 'Message text must be between 1 and 4,000 characters.';
  END IF;

  UPDATE public.messages
  SET content = trim(_content),
      edited_at = now()
  WHERE id = _message_id
    AND sender_id = auth.uid()
    AND deleted_at IS NULL
    AND visit_request_id IS NULL
    AND bargain_request_id IS NULL
    AND created_at >= now() - interval '15 minutes'
  RETURNING * INTO v_message;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This message can no longer be edited.';
  END IF;

  RETURN v_message;
END;
$$;

REVOKE ALL ON FUNCTION public.edit_own_message(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.edit_own_message(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_own_message(_message_id uuid)
RETURNS public.messages
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_message public.messages;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to delete a message.';
  END IF;

  UPDATE public.messages
  SET content = '',
      attachment_path = NULL,
      attachment_name = NULL,
      attachment_mime_type = NULL,
      deleted_at = now()
  WHERE id = _message_id
    AND sender_id = auth.uid()
    AND deleted_at IS NULL
    AND visit_request_id IS NULL
    AND bargain_request_id IS NULL
  RETURNING * INTO v_message;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This message could not be deleted.';
  END IF;

  RETURN v_message;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_own_message(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_own_message(uuid) TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'message-attachments',
  'message-attachments',
  false,
  10485760,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'application/pdf',
    'text/plain'
  ]
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Users can upload their own message attachments"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'message-attachments'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Conversation participants can download message attachments"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'message-attachments'
    AND EXISTS (
      SELECT 1
      FROM public.messages AS message
      WHERE message.attachment_path = name
        AND auth.uid() IN (message.sender_id, message.receiver_id)
    )
  );

CREATE POLICY "Users can delete their own message attachments"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'message-attachments'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
