CREATE OR REPLACE FUNCTION public.get_active_premium_plan(_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  paid_plan_record RECORD;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> _user_id THEN
    RETURN jsonb_build_object('active', false, 'reason', 'Unauthorized');
  END IF;

  SELECT plan_id, expires_at
  INTO paid_plan_record
  FROM public.premium_orders
  WHERE user_id = _user_id
    AND status = 'paid'
    AND plan_id = 'pro'
    AND expires_at > now()
  ORDER BY expires_at DESC
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'active', true,
      'plan_id', paid_plan_record.plan_id,
      'expires_at', paid_plan_record.expires_at,
      'source', 'purchase'
    );
  END IF;

  RETURN jsonb_build_object(
    'active', false,
    'plan_id', 'free',
    'free_limit', 2
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_premium_contact(_user_id uuid, _property_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  pro_plan_record RECORD;
  plan_limit INTEGER := 2;
  used_count INTEGER := 0;
  already_contacted BOOLEAN := false;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> _user_id THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'Unauthorized');
  END IF;

  SELECT plan_id, expires_at
  INTO pro_plan_record
  FROM public.premium_orders
  WHERE user_id = _user_id
    AND status = 'paid'
    AND plan_id = 'pro'
    AND expires_at > now()
  ORDER BY expires_at DESC
  LIMIT 1;

  SELECT EXISTS (
    SELECT 1
    FROM public.tenant_contacts
    WHERE user_id = _user_id
      AND property_id = _property_id
  ) INTO already_contacted;

  IF pro_plan_record IS NOT NULL THEN
    IF NOT already_contacted THEN
      INSERT INTO public.tenant_contacts (user_id, property_id)
      VALUES (_user_id, _property_id);
    END IF;

    RETURN jsonb_build_object(
      'allowed', true,
      'reason', 'Pro access granted',
      'plan_id', 'pro',
      'limit', NULL,
      'used', NULL,
      'remaining', NULL,
      'expires_at', pro_plan_record.expires_at,
      'source', 'purchase'
    );
  END IF;

  SELECT COUNT(DISTINCT property_id)::INTEGER
  INTO used_count
  FROM public.tenant_contacts
  WHERE user_id = _user_id
    AND contacted_at = CURRENT_DATE;

  IF NOT already_contacted AND used_count >= plan_limit THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'Free limit reached',
      'plan_id', 'free',
      'limit', plan_limit,
      'used', used_count,
      'remaining', 0
    );
  END IF;

  IF NOT already_contacted THEN
    INSERT INTO public.tenant_contacts (user_id, property_id)
    VALUES (_user_id, _property_id);
    used_count := used_count + 1;
  END IF;

  RETURN jsonb_build_object(
    'allowed', true,
    'reason', 'Free access granted',
    'plan_id', 'free',
    'limit', plan_limit,
    'used', used_count,
    'remaining', GREATEST(plan_limit - used_count, 0)
  );
END;
$$;