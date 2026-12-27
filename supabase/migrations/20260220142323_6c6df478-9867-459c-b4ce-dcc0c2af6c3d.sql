
-- Fix 1: AI chat conversations UPDATE policy - restrict to session owner
DROP POLICY IF EXISTS "Anyone can update their session conversations" ON public.ai_chat_conversations;

CREATE POLICY "Users can update own conversations"
ON public.ai_chat_conversations
FOR UPDATE
USING (
  (auth.uid() IS NOT NULL AND auth.uid() = user_id)
  OR
  (auth.uid() IS NULL AND user_id IS NULL)
);

-- Fix 2: Scratch card - generate reward server-side, add auth check
CREATE OR REPLACE FUNCTION public.claim_scratch_card_reward(user_id_param UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  reward_amount INTEGER;
  existing_card RECORD;
BEGIN
  -- Auth check
  IF auth.uid() IS NULL OR auth.uid() != user_id_param THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Check if already scratched today
  SELECT * INTO existing_card
  FROM daily_scratch_cards
  WHERE user_id = user_id_param 
  AND scratch_date = CURRENT_DATE;
  
  IF existing_card IS NOT NULL THEN
    RETURN NULL;
  END IF;
  
  -- SERVER generates random reward (10-99) with weighting
  reward_amount := floor(random() * 90 + 10)::INTEGER;
  
  INSERT INTO daily_scratch_cards (user_id, scratch_date, reward_amount, is_claimed, claimed_at)
  VALUES (user_id_param, CURRENT_DATE, reward_amount, true, now());
  
  INSERT INTO user_coins (user_id, balance, total_earned)
  VALUES (user_id_param, reward_amount, reward_amount)
  ON CONFLICT (user_id) 
  DO UPDATE SET 
    balance = user_coins.balance + reward_amount,
    total_earned = user_coins.total_earned + reward_amount,
    updated_at = now();
  
  INSERT INTO coin_transactions (user_id, amount, transaction_type, source, description)
  VALUES (user_id_param, reward_amount, 'earn', 'scratch_card', 'Daily Scratch Card Reward');
  
  RETURN reward_amount;
END;
$$;

-- Fix 5: Add auth checks to vulnerable RPC functions
CREATE OR REPLACE FUNCTION public.request_coin_withdrawal(user_id_param UUID, amount_param INTEGER, upi_id_param TEXT)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_balance INTEGER;
BEGIN
  -- Auth check
  IF auth.uid() IS NULL OR auth.uid() != user_id_param THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF amount_param < 100 THEN
    RETURN FALSE;
  END IF;
  
  SELECT balance INTO current_balance
  FROM user_coins
  WHERE user_id = user_id_param;
  
  IF current_balance IS NULL OR current_balance < amount_param THEN
    RETURN FALSE;
  END IF;
  
  UPDATE user_coins
  SET balance = balance - amount_param,
      total_withdrawn = total_withdrawn + amount_param,
      updated_at = now()
  WHERE user_id = user_id_param;
  
  INSERT INTO withdrawal_requests (user_id, amount, upi_id, status)
  VALUES (user_id_param, amount_param, upi_id_param, 'pending');
  
  INSERT INTO coin_transactions (user_id, amount, transaction_type, source, description)
  VALUES (user_id_param, -amount_param, 'withdraw', 'withdrawal', 'Withdrawal request of ' || amount_param || ' coins');
  
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.can_post_property(user_id_param UUID)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_trust_record user_trust%ROWTYPE;
  daily_count integer;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() != user_id_param THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'Unauthorized');
  END IF;

  SELECT * INTO user_trust_record FROM user_trust WHERE user_id = user_id_param;
  
  IF NOT FOUND THEN
    INSERT INTO user_trust (user_id, trust_level, daily_post_limit)
    VALUES (user_id_param, 'new', 1)
    RETURNING * INTO user_trust_record;
  END IF;
  
  IF user_trust_record.is_suspended AND (user_trust_record.suspended_until IS NULL OR user_trust_record.suspended_until > now()) THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'Account suspended: ' || COALESCE(user_trust_record.suspension_reason, 'Policy violation'));
  END IF;
  
  SELECT COALESCE(post_count, 0) INTO daily_count
  FROM daily_posts
  WHERE user_id = user_id_param AND post_date = CURRENT_DATE;
  
  IF daily_count >= user_trust_record.daily_post_limit THEN
    RETURN jsonb_build_object(
      'allowed', false, 
      'reason', 'Daily limit reached. You can post ' || user_trust_record.daily_post_limit || ' listing(s) per day.',
      'limit', user_trust_record.daily_post_limit,
      'used', daily_count
    );
  END IF;
  
  RETURN jsonb_build_object(
    'allowed', true, 
    'remaining', user_trust_record.daily_post_limit - daily_count,
    'limit', user_trust_record.daily_post_limit,
    'trust_level', user_trust_record.trust_level
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_property_post(user_id_param UUID)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR auth.uid() != user_id_param THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  INSERT INTO daily_posts (user_id, post_date, post_count)
  VALUES (user_id_param, CURRENT_DATE, 1)
  ON CONFLICT (user_id, post_date)
  DO UPDATE SET post_count = daily_posts.post_count + 1;
  
  UPDATE user_trust
  SET total_posts = total_posts + 1, updated_at = now()
  WHERE user_id = user_id_param;
  
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.grant_phone_verified_badge(user_id_param UUID)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR auth.uid() != user_id_param THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  INSERT INTO user_badges (user_id, badge_type)
  VALUES (user_id_param, 'phone_verified')
  ON CONFLICT (user_id, badge_type) DO NOTHING;
  
  UPDATE profiles
  SET phone_verified = true, phone_verified_at = now()
  WHERE user_id = user_id_param;
  
  PERFORM upgrade_trust_level(user_id_param);
  
  RETURN true;
END;
$$;
