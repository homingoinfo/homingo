CREATE OR REPLACE FUNCTION public.get_active_premium_plan(_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  paid_plan_record RECORD;
  boost_record RECORD;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> _user_id THEN
    RETURN jsonb_build_object('active', false, 'reason', 'Unauthorized');
  END IF;

  SELECT plan_id, expires_at
  INTO paid_plan_record
  FROM public.premium_orders
  WHERE user_id = _user_id
    AND status = 'paid'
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

  SELECT boost_type, expires_at
  INTO boost_record
  FROM public.user_boosts
  WHERE user_id = _user_id
    AND is_active = true
    AND expires_at > now()
  ORDER BY expires_at DESC
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'active', true,
      'plan_id', CASE WHEN boost_record.boost_type = 'towny_plus' THEN 'plus' ELSE 'basic' END,
      'expires_at', boost_record.expires_at,
      'source', 'boost'
    );
  END IF;

  RETURN jsonb_build_object('active', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.record_premium_contact(_user_id UUID, _property_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  active_plan_record RECORD;
  paid_plan_record RECORD;
  boost_record RECORD;
  plan_limit INTEGER;
  used_count INTEGER := 0;
  already_contacted BOOLEAN := false;
  remaining_count INTEGER;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> _user_id THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'Unauthorized');
  END IF;

  SELECT plan_id, expires_at, 'purchase'::TEXT AS source
  INTO paid_plan_record
  FROM public.premium_orders
  WHERE user_id = _user_id
    AND status = 'paid'
    AND expires_at > now()
  ORDER BY expires_at DESC
  LIMIT 1;

  IF FOUND THEN
    active_plan_record := paid_plan_record;
  ELSE
    SELECT CASE WHEN boost_type = 'towny_plus' THEN 'plus' ELSE 'basic' END AS plan_id,
           expires_at,
           'boost'::TEXT AS source
    INTO boost_record
    FROM public.user_boosts
    WHERE user_id = _user_id
      AND is_active = true
      AND expires_at > now()
    ORDER BY expires_at DESC
    LIMIT 1;

    IF FOUND THEN
      active_plan_record := boost_record;
    END IF;
  END IF;

  IF active_plan_record IS NULL THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'Premium access required',
      'plan_id', NULL,
      'limit', 0,
      'used', 0,
      'remaining', 0
    );
  END IF;

  plan_limit := CASE active_plan_record.plan_id
    WHEN 'basic' THEN 5
    WHEN 'plus' THEN 20
    WHEN 'pro' THEN NULL
    ELSE 0
  END;

  SELECT EXISTS (
    SELECT 1
    FROM public.tenant_contacts
    WHERE user_id = _user_id
      AND property_id = _property_id
  ) INTO already_contacted;

  IF plan_limit IS NOT NULL THEN
    SELECT COUNT(DISTINCT property_id)::INTEGER
    INTO used_count
    FROM public.tenant_contacts
    WHERE user_id = _user_id
      AND contacted_at = CURRENT_DATE;

    IF NOT already_contacted AND used_count >= plan_limit THEN
      RETURN jsonb_build_object(
        'allowed', false,
        'reason', 'Daily contact limit reached',
        'plan_id', active_plan_record.plan_id,
        'limit', plan_limit,
        'used', used_count,
        'remaining', 0,
        'expires_at', active_plan_record.expires_at,
        'source', active_plan_record.source
      );
    END IF;
  END IF;

  IF NOT already_contacted THEN
    INSERT INTO public.tenant_contacts (user_id, property_id)
    VALUES (_user_id, _property_id);
  END IF;

  IF plan_limit IS NULL THEN
    RETURN jsonb_build_object(
      'allowed', true,
      'plan_id', active_plan_record.plan_id,
      'limit', -1,
      'used', used_count,
      'remaining', -1,
      'expires_at', active_plan_record.expires_at,
      'source', active_plan_record.source,
      'already_contacted', already_contacted
    );
  END IF;

  remaining_count := GREATEST(plan_limit - (used_count + CASE WHEN already_contacted THEN 0 ELSE 1 END), 0);

  RETURN jsonb_build_object(
    'allowed', true,
    'plan_id', active_plan_record.plan_id,
    'limit', plan_limit,
    'used', used_count + CASE WHEN already_contacted THEN 0 ELSE 1 END,
    'remaining', remaining_count,
    'expires_at', active_plan_record.expires_at,
    'source', active_plan_record.source,
    'already_contacted', already_contacted
  );
END;
$$;