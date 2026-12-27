
-- Table for admin-managed premium settings
CREATE TABLE public.admin_premium_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key text UNIQUE NOT NULL,
  setting_value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

ALTER TABLE public.admin_premium_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage premium settings"
ON public.admin_premium_settings FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can read premium settings"
ON public.admin_premium_settings FOR SELECT
USING (true);

-- Insert default setting for global free access
INSERT INTO public.admin_premium_settings (setting_key, setting_value)
VALUES ('global_free_premium', 'false');

-- Add paused column to premium_orders
ALTER TABLE public.premium_orders ADD COLUMN IF NOT EXISTS is_paused boolean NOT NULL DEFAULT false;
ALTER TABLE public.premium_orders ADD COLUMN IF NOT EXISTS paused_at timestamptz;
ALTER TABLE public.premium_orders ADD COLUMN IF NOT EXISTS remaining_days integer;

-- Function to check if global free premium is active
CREATE OR REPLACE FUNCTION public.is_global_free_premium()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM admin_premium_settings
    WHERE setting_key = 'global_free_premium'
    AND setting_value = 'true'
  );
$$;

-- Admin function to grant free premium to a user
CREATE OR REPLACE FUNCTION public.admin_grant_free_premium(
  _target_user_id uuid,
  _duration_days integer,
  _admin_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  now_ts TIMESTAMPTZ := now();
  new_expiry TIMESTAMPTZ;
  existing_expiry TIMESTAMPTZ;
BEGIN
  IF NOT has_role(_admin_user_id, 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  SELECT expires_at INTO existing_expiry
  FROM premium_orders
  WHERE user_id = _target_user_id AND status = 'paid' AND plan_id = 'pro' AND expires_at > now_ts AND is_paused = false
  ORDER BY expires_at DESC LIMIT 1;

  IF existing_expiry IS NOT NULL THEN
    new_expiry := existing_expiry + (_duration_days || ' days')::INTERVAL;
  ELSE
    new_expiry := now_ts + (_duration_days || ' days')::INTERVAL;
  END IF;

  INSERT INTO premium_orders (user_id, plan_id, amount, currency, duration_days, status, provider, provider_order_id, paid_at, expires_at)
  VALUES (_target_user_id, 'pro', 0, 'INR', _duration_days, 'paid', 'admin_grant', 'admin_' || _target_user_id::text || '_' || extract(epoch from now_ts)::bigint, now_ts, new_expiry);

  INSERT INTO user_boosts (user_id, expires_at, boost_type, source, is_active)
  VALUES (_target_user_id, new_expiry, 'premium_pro', 'admin_grant', true);

  RETURN jsonb_build_object('success', true, 'expires_at', new_expiry);
END;
$$;

-- Admin function to pause/resume a premium order
CREATE OR REPLACE FUNCTION public.admin_toggle_premium_pause(
  _order_id uuid,
  _admin_user_id uuid,
  _action text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  order_record RECORD;
  remaining INTEGER;
  new_expiry TIMESTAMPTZ;
BEGIN
  IF NOT has_role(_admin_user_id, 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  SELECT * INTO order_record FROM premium_orders WHERE id = _order_id AND status = 'paid';

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Order not found');
  END IF;

  IF _action = 'pause' AND NOT order_record.is_paused THEN
    remaining := GREATEST(0, EXTRACT(DAY FROM (order_record.expires_at - now()))::INTEGER);
    UPDATE premium_orders SET is_paused = true, paused_at = now(), remaining_days = remaining WHERE id = _order_id;
    RETURN jsonb_build_object('success', true, 'action', 'paused', 'remaining_days', remaining);

  ELSIF _action = 'resume' AND order_record.is_paused THEN
    remaining := COALESCE(order_record.remaining_days, 0);
    new_expiry := now() + (remaining || ' days')::INTERVAL;
    UPDATE premium_orders SET is_paused = false, paused_at = NULL, remaining_days = NULL, expires_at = new_expiry WHERE id = _order_id;
    RETURN jsonb_build_object('success', true, 'action', 'resumed', 'new_expiry', new_expiry);

  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'Invalid action or already in that state');
  END IF;
END;
$$;
