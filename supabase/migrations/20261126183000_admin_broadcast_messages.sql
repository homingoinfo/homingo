CREATE OR REPLACE FUNCTION public.send_admin_broadcast_message(
  _content text,
  _receiver_user_id uuid DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sender_id uuid := auth.uid();
  v_inserted_count integer;
  v_content text := NULLIF(trim(_content), '');
BEGIN
  IF v_sender_id IS NULL OR NOT public.has_role(v_sender_id, 'admin') THEN
    RAISE EXCEPTION 'Only admins can send platform messages.';
  END IF;

  IF v_content IS NULL THEN
    RAISE EXCEPTION 'Message content cannot be empty.';
  END IF;

  IF char_length(v_content) > 4000 THEN
    RAISE EXCEPTION 'Message content must be 4,000 characters or fewer.';
  END IF;

  IF _receiver_user_id IS NULL THEN
    INSERT INTO public.messages (sender_id, receiver_id, content)
    SELECT v_sender_id, profile.user_id, v_content
    FROM public.profiles AS profile
    WHERE profile.user_id <> v_sender_id;
  ELSE
    IF _receiver_user_id = v_sender_id THEN
      RAISE EXCEPTION 'Choose another user to receive this message.';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.profiles AS profile
      WHERE profile.user_id = _receiver_user_id
    ) THEN
      RAISE EXCEPTION 'The selected user could not be found.';
    END IF;

    INSERT INTO public.messages (sender_id, receiver_id, content)
    VALUES (v_sender_id, _receiver_user_id, v_content);
  END IF;

  GET DIAGNOSTICS v_inserted_count = ROW_COUNT;
  IF v_inserted_count = 0 THEN
    RAISE EXCEPTION 'There are no users to receive this message.';
  END IF;

  RETURN v_inserted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.send_admin_broadcast_message(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.send_admin_broadcast_message(text, uuid) TO authenticated;
