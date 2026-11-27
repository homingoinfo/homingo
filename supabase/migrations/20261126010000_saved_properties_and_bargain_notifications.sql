CREATE TABLE public.saved_properties (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  property_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, property_id)
);

ALTER TABLE public.saved_properties ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, DELETE ON public.saved_properties TO authenticated;

CREATE POLICY "Users can manage their own saved properties"
  ON public.saved_properties
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.hidden_conversations (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  partner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  hidden_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, partner_id),
  CHECK (user_id <> partner_id)
);

ALTER TABLE public.hidden_conversations ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.hidden_conversations TO authenticated;

CREATE POLICY "Users can view their hidden conversations"
  ON public.hidden_conversations
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.hide_conversations(_partner_ids uuid[])
RETURNS TABLE (partner_id uuid, hidden_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Sign in to manage conversations.';
  END IF;

  IF COALESCE(cardinality(_partner_ids), 0) = 0 THEN
    RAISE EXCEPTION 'Select at least one conversation.';
  END IF;

  INSERT INTO public.hidden_conversations (user_id, partner_id, hidden_at)
  SELECT v_user_id, DISTINCT_PARTNERS.partner_id, now()
  FROM (
    SELECT DISTINCT partner_id
    FROM unnest(_partner_ids) AS partner_ids(partner_id)
    WHERE partner_id <> v_user_id
  ) AS DISTINCT_PARTNERS
  ON CONFLICT (user_id, partner_id)
  DO UPDATE SET hidden_at = EXCLUDED.hidden_at;

  RETURN QUERY
  SELECT hidden.partner_id, hidden.hidden_at
  FROM public.hidden_conversations AS hidden
  WHERE hidden.user_id = v_user_id
    AND hidden.partner_id = ANY(_partner_ids);
END;
$$;

REVOKE ALL ON FUNCTION public.hide_conversations(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.hide_conversations(uuid[]) TO authenticated;

ALTER TABLE public.messages
  ADD COLUMN bargain_request_id uuid
  REFERENCES public.bargain_requests(id)
  ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.notify_bargain_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actual_owner_id uuid;
  v_property_title text;
  v_body text;
BEGIN
  SELECT user_id, title
  INTO v_actual_owner_id, v_property_title
  FROM public.properties
  WHERE id = NEW.property_id;

  IF v_actual_owner_id IS NULL OR v_actual_owner_id <> NEW.owner_id THEN
    RAISE EXCEPTION 'Bargain request owner does not match the property owner.';
  END IF;

  IF NEW.requester_id = NEW.owner_id THEN
    RAISE EXCEPTION 'You cannot bargain on your own property.';
  END IF;

  v_body := format(
    'Offer for "%s": INR %s (listed at INR %s).%s',
    v_property_title,
    to_char(NEW.offered_price, 'FM9,999,999,999'),
    to_char(NEW.original_price, 'FM9,999,999,999'),
    CASE
      WHEN NULLIF(trim(NEW.message), '') IS NULL THEN ''
      ELSE E'\nMessage: ' || trim(NEW.message)
    END
  );

  INSERT INTO public.messages (
    sender_id,
    receiver_id,
    content,
    property_id,
    bargain_request_id
  )
  VALUES (
    NEW.requester_id,
    NEW.owner_id,
    'Bargain offer: ' || v_body,
    NEW.property_id::text,
    NEW.id
  );

  INSERT INTO public.user_notifications (user_id, title, body, data)
  VALUES (
    NEW.owner_id,
    'New bargain offer',
    v_body,
    jsonb_build_object(
      'type', 'bargain_request',
      'request_id', NEW.id,
      'property_id', NEW.property_id,
      'requester_id', NEW.requester_id
    )
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER notify_bargain_request_after_insert
  AFTER INSERT ON public.bargain_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_bargain_request();

CREATE OR REPLACE FUNCTION public.notify_message_recipient()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_sender_name text;
BEGIN
  IF NEW.visit_request_id IS NOT NULL
    OR NEW.bargain_request_id IS NOT NULL
    OR NEW.receiver_id = NEW.sender_id
  THEN
    RETURN NEW;
  END IF;

  SELECT name
  INTO v_sender_name
  FROM public.profiles
  WHERE user_id = NEW.sender_id;

  INSERT INTO public.user_notifications (user_id, title, body, data)
  VALUES (
    NEW.receiver_id,
    'New message',
    format('%s: %s', COALESCE(NULLIF(v_sender_name, ''), 'Someone'), left(NEW.content, 180)),
    jsonb_build_object(
      'type', 'message',
      'message_id', NEW.id,
      'sender_id', NEW.sender_id,
      'property_id', NEW.property_id
    )
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER notify_message_recipient_after_insert
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_message_recipient();
