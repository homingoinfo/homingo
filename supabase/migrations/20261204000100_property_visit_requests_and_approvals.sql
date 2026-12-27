CREATE TABLE IF NOT EXISTS public.property_visit_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  requester_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_kind text NOT NULL CHECK (request_kind IN ('visit', 'roommate')),
  requester_name text NOT NULL,
  requester_phone text NOT NULL,
  visit_date date NOT NULL,
  visit_time text NOT NULL,
  message text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS property_visit_requests_participants_idx
  ON public.property_visit_requests (requester_id, owner_id, created_at DESC);

ALTER TABLE public.property_visit_requests ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.property_visit_requests TO authenticated;

DROP POLICY IF EXISTS "Participants can view property visit requests"
  ON public.property_visit_requests;
CREATE POLICY "Participants can view property visit requests"
  ON public.property_visit_requests
  FOR SELECT
  USING (auth.uid() = requester_id OR auth.uid() = owner_id);

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS visit_request_id uuid
  REFERENCES public.property_visit_requests(id)
  ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.create_property_visit_request(
  _property_id uuid,
  _requester_name text,
  _requester_phone text,
  _visit_date date,
  _visit_time text,
  _message text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_requester_id uuid := auth.uid();
  v_owner_id uuid;
  v_property_title text;
  v_property_type text;
  v_request_kind text;
  v_request_id uuid;
  v_request_label text;
  v_body text;
BEGIN
  IF v_requester_id IS NULL THEN
    RAISE EXCEPTION 'Sign in to request a visit.';
  END IF;

  IF NULLIF(trim(_requester_name), '') IS NULL
    OR NULLIF(trim(_requester_phone), '') IS NULL
    OR _visit_date IS NULL
    OR _visit_date < CURRENT_DATE
    OR NULLIF(trim(_visit_time), '') IS NULL
  THEN
    RAISE EXCEPTION 'Enter your name, phone, and a valid future visit date and time.';
  END IF;

  SELECT p.user_id, p.title, p.property_type
  INTO v_owner_id, v_property_title, v_property_type
  FROM public.properties AS p
  WHERE p.id = _property_id
    AND COALESCE(p.status, 'active') = 'active'
    AND COALESCE(p.is_hidden, false) = false;

  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'This property is not available for visit requests.';
  END IF;

  IF v_owner_id = v_requester_id THEN
    RAISE EXCEPTION 'You cannot request a visit to your own property.';
  END IF;

  v_request_kind := CASE
    WHEN lower(v_property_type) IN ('roommate', 'need roommate') THEN 'roommate'
    ELSE 'visit'
  END;
  v_request_label := CASE
    WHEN v_request_kind = 'roommate' THEN 'roommate viewing'
    ELSE 'property visit'
  END;

  INSERT INTO public.property_visit_requests (
    property_id,
    requester_id,
    owner_id,
    request_kind,
    requester_name,
    requester_phone,
    visit_date,
    visit_time,
    message
  )
  VALUES (
    _property_id,
    v_requester_id,
    v_owner_id,
    v_request_kind,
    trim(_requester_name),
    trim(_requester_phone),
    _visit_date,
    trim(_visit_time),
    NULLIF(trim(_message), '')
  )
  RETURNING id INTO v_request_id;

  v_body := format(
    '%s requested a %s for "%s" on %s at %s.%s',
    trim(_requester_name),
    v_request_label,
    v_property_title,
    to_char(_visit_date, 'DD Mon YYYY'),
    trim(_visit_time),
    CASE
      WHEN NULLIF(trim(_message), '') IS NULL THEN ''
      ELSE E'\nMessage: ' || trim(_message)
    END
  );

  INSERT INTO public.messages (
    sender_id,
    receiver_id,
    content,
    property_id,
    visit_request_id
  )
  VALUES (
    v_requester_id,
    v_owner_id,
    v_body,
    _property_id::text,
    v_request_id
  );

  INSERT INTO public.user_notifications (user_id, title, body, data)
  VALUES
    (
      v_owner_id,
      CASE
        WHEN v_request_kind = 'roommate' THEN 'Roommate request received'
        ELSE 'Visit request received'
      END,
      v_body,
      jsonb_build_object(
        'type', 'property_visit_request',
        'request_id', v_request_id,
        'property_id', _property_id,
        'request_kind', v_request_kind,
        'status', 'pending'
      )
    ),
    (
      v_requester_id,
      CASE
        WHEN v_request_kind = 'roommate' THEN 'Roommate request sent'
        ELSE 'Visit request sent'
      END,
      format('Your request for "%s" is waiting for the owner to approve it.', v_property_title),
      jsonb_build_object(
        'type', 'property_visit_request_sent',
        'request_id', v_request_id,
        'property_id', _property_id,
        'request_kind', v_request_kind,
        'status', 'pending'
      )
    );

  RETURN v_request_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_to_property_visit_request(
  _request_id uuid,
  _decision text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_request public.property_visit_requests%ROWTYPE;
  v_property_title text;
  v_request_label text;
  v_status_label text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in to respond to this request.';
  END IF;

  IF _decision IS NULL OR _decision NOT IN ('approved', 'declined') THEN
    RAISE EXCEPTION 'Choose approve or decline.';
  END IF;

  SELECT *
  INTO v_request
  FROM public.property_visit_requests
  WHERE id = _request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Request not found.';
  END IF;

  IF v_request.owner_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the property owner can respond to this request.';
  END IF;

  IF v_request.status <> 'pending' THEN
    RAISE EXCEPTION 'This request has already been answered.';
  END IF;

  UPDATE public.property_visit_requests
  SET status = _decision, updated_at = now()
  WHERE id = _request_id
  RETURNING * INTO v_request;

  SELECT title
  INTO v_property_title
  FROM public.properties
  WHERE id = v_request.property_id;

  v_request_label := CASE
    WHEN v_request.request_kind = 'roommate' THEN 'roommate request'
    ELSE 'visit request'
  END;
  v_status_label := CASE
    WHEN _decision = 'approved' THEN 'approved'
    ELSE 'declined'
  END;

  UPDATE public.user_notifications
  SET data = COALESCE(data, '{}'::jsonb) || jsonb_build_object('status', _decision),
      is_read = true
  WHERE user_id = v_request.owner_id
    AND data->>'request_id' = v_request.id::text;

  INSERT INTO public.messages (
    sender_id,
    receiver_id,
    content,
    property_id,
    visit_request_id
  )
  VALUES (
    v_request.owner_id,
    v_request.requester_id,
    format('Your %s for "%s" was %s.', v_request_label, v_property_title, v_status_label),
    v_request.property_id::text,
    v_request.id
  );

  INSERT INTO public.user_notifications (user_id, title, body, data)
  VALUES (
    v_request.requester_id,
    CASE
      WHEN _decision = 'approved' AND v_request.request_kind = 'roommate'
        THEN 'Roommate request approved'
      WHEN _decision = 'approved' THEN 'Visit request approved'
      WHEN v_request.request_kind = 'roommate' THEN 'Roommate request declined'
      ELSE 'Visit request declined'
    END,
    format('The owner %s your %s for "%s".', v_status_label, v_request_label, v_property_title),
    jsonb_build_object(
      'type', 'property_visit_request_response',
      'request_id', v_request.id,
      'property_id', v_request.property_id,
      'request_kind', v_request.request_kind,
      'status', _decision
    )
  );

  RETURN jsonb_build_object(
    'request_id', v_request.id,
    'status', v_request.status,
    'requester_id', v_request.requester_id,
    'property_id', v_request.property_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_property_visit_request(uuid, text, text, date, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_property_visit_request(uuid, text, text, date, text, text)
  TO authenticated;

REVOKE ALL ON FUNCTION public.respond_to_property_visit_request(uuid, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_property_visit_request(uuid, text)
  TO authenticated;

NOTIFY pgrst, 'reload schema';
