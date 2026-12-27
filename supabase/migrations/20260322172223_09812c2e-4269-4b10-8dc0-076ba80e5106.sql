
-- Admin can view all referral codes
CREATE POLICY "Admins can view all referral codes" ON public.referral_codes
FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can view all coin transactions
CREATE POLICY "Admins can view all coin transactions" ON public.coin_transactions
FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can view all user coins
CREATE POLICY "Admins can view all user coins" ON public.user_coins
FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can view all withdrawal requests
CREATE POLICY "Admins can view all withdrawal requests" ON public.withdrawal_requests
FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can update withdrawal requests (approve/reject)
CREATE POLICY "Admins can update withdrawal requests" ON public.withdrawal_requests
FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can view all scratch cards
CREATE POLICY "Admins can view all scratch cards" ON public.daily_scratch_cards
FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can view all referrals
CREATE POLICY "Admins can view all referrals" ON public.referrals
FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can update user coins (for adjustments)
CREATE POLICY "Admins can update user coins" ON public.user_coins
FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
