
CREATE OR REPLACE FUNCTION public.get_active_premium_plan(_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  paid_plan_record RECORD;
  global_free BOOLEAN;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> _user_id THEN
    RETURN jsonb_build_object('active', false, 'reason', 'Unauthorized');
  END IF;

  -- Check global free premium
  SELECT EXISTS (
    SELECT 1 FROM admin_premium_settings
    WHERE setting_key = 'global_free_premium' AND setting_value = 'true'
  ) INTO global_free;

  IF global_free THEN
    RETURN jsonb_build_object(
      'active', true,
      'plan_id', 'pro',
      'expires_at', NULL,
      'source', 'boost'
    );
  END IF;

  SELECT plan_id, expires_at
  INTO paid_plan_record
  FROM public.premium_orders
  WHERE user_id = _user_id
    AND status = 'paid'
    AND plan_id = 'pro'
    AND expires_at > now()
    AND is_paused = false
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
