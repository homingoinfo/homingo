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
  SELECT v_user_id, selected_partners.partner_id, now()
  FROM (
    SELECT DISTINCT requested_partners.partner_id
    FROM unnest(_partner_ids) AS requested_partners(partner_id)
    WHERE requested_partners.partner_id <> v_user_id
  ) AS selected_partners
  ON CONFLICT ON CONSTRAINT hidden_conversations_pkey
  DO UPDATE SET hidden_at = EXCLUDED.hidden_at;

  RETURN QUERY
  SELECT hidden.partner_id, hidden.hidden_at
  FROM public.hidden_conversations AS hidden
  WHERE hidden.user_id = v_user_id
    AND hidden.partner_id = ANY(_partner_ids);
END;
$$;

NOTIFY pgrst, 'reload schema';
