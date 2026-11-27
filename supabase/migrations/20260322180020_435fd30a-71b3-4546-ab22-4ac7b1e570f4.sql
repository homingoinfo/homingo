
CREATE OR REPLACE FUNCTION public.redeem_coins_for_premium(
  _user_id uuid,
  _plan_type text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  required_coins INTEGER;
  duration_days INTEGER;
  current_balance INTEGER;
  now_ts TIMESTAMPTZ := now();
  new_expiry TIMESTAMPTZ;
  existing_expiry TIMESTAMPTZ;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> _user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  IF _plan_type = 'week' THEN
    required_coins := 499;
    duration_days := 7;
  ELSIF _plan_type = 'month' THEN
    required_coins := 999;
    duration_days := 30;
  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'Invalid plan type');
  END IF;

  SELECT balance INTO current_balance FROM user_coins WHERE user_id = _user_id;

  IF current_balance IS NULL OR current_balance < required_coins THEN
    RETURN jsonb_build_object('success', false, 'error', 'Insufficient coins', 'required', required_coins, 'balance', COALESCE(current_balance, 0));
  END IF;

  -- Check existing premium expiry to stack
  SELECT expires_at INTO existing_expiry
  FROM premium_orders
  WHERE user_id = _user_id AND status = 'paid' AND plan_id = 'pro' AND expires_at > now_ts
  ORDER BY expires_at DESC LIMIT 1;

  IF existing_expiry IS NOT NULL THEN
    new_expiry := existing_expiry + (duration_days || ' days')::INTERVAL;
  ELSE
    new_expiry := now_ts + (duration_days || ' days')::INTERVAL;
  END IF;

  -- Deduct coins
  UPDATE user_coins
  SET balance = balance - required_coins, updated_at = now_ts
  WHERE user_id = _user_id;

  -- Record transaction
  INSERT INTO coin_transactions (user_id, amount, transaction_type, source, description)
  VALUES (_user_id, -required_coins, 'redeem', 'premium_redemption', 'Redeemed ' || required_coins || ' coins for Pro ' || _plan_type);

  -- Create premium order
  INSERT INTO premium_orders (user_id, plan_id, amount, currency, duration_days, status, provider, provider_order_id, paid_at, expires_at)
  VALUES (_user_id, 'pro', 0, 'INR', duration_days, 'paid', 'coin_redemption', 'coins_' || _user_id::text || '_' || extract(epoch from now_ts)::bigint, now_ts, new_expiry);

  -- Create boost
  INSERT INTO user_boosts (user_id, expires_at, boost_type, source, is_active)
  VALUES (_user_id, new_expiry, 'premium_pro', 'coin_redemption', true);

  RETURN jsonb_build_object('success', true, 'expires_at', new_expiry, 'coins_spent', required_coins, 'plan_type', _plan_type);
END;
$$;
