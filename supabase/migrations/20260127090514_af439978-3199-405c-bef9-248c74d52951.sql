-- Create table for daily scratch card rewards
CREATE TABLE public.daily_scratch_cards (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  scratch_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reward_amount INTEGER NOT NULL,
  is_claimed BOOLEAN NOT NULL DEFAULT false,
  claimed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, scratch_date)
);

-- Enable Row Level Security
ALTER TABLE public.daily_scratch_cards ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own scratch cards" 
ON public.daily_scratch_cards 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their daily scratch card" 
ON public.daily_scratch_cards 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own scratch cards" 
ON public.daily_scratch_cards 
FOR UPDATE 
USING (auth.uid() = user_id);

-- Function to claim daily scratch card reward
CREATE OR REPLACE FUNCTION public.claim_scratch_card_reward(
  user_id_param UUID,
  reward_amount_param INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  existing_card RECORD;
BEGIN
  -- Check if already scratched today
  SELECT * INTO existing_card
  FROM daily_scratch_cards
  WHERE user_id = user_id_param 
  AND scratch_date = CURRENT_DATE;
  
  IF existing_card IS NOT NULL THEN
    RETURN false;
  END IF;
  
  -- Create scratch card record
  INSERT INTO daily_scratch_cards (user_id, scratch_date, reward_amount, is_claimed, claimed_at)
  VALUES (user_id_param, CURRENT_DATE, reward_amount_param, true, now());
  
  -- Add coins to user balance
  INSERT INTO user_coins (user_id, balance, total_earned)
  VALUES (user_id_param, reward_amount_param, reward_amount_param)
  ON CONFLICT (user_id) 
  DO UPDATE SET 
    balance = user_coins.balance + reward_amount_param,
    total_earned = user_coins.total_earned + reward_amount_param,
    updated_at = now();
  
  -- Record transaction
  INSERT INTO coin_transactions (user_id, amount, transaction_type, source, description)
  VALUES (user_id_param, reward_amount_param, 'earn', 'scratch_card', 'Daily Scratch Card Reward');
  
  RETURN true;
END;
$$;