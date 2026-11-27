CREATE TABLE IF NOT EXISTS public.premium_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  plan_id TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  duration_days INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'created',
  provider TEXT NOT NULL DEFAULT 'razorpay',
  provider_order_id TEXT NOT NULL UNIQUE,
  provider_payment_id TEXT UNIQUE,
  provider_signature TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  paid_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_premium_orders_user_status_expiry
  ON public.premium_orders (user_id, status, expires_at DESC);

CREATE INDEX IF NOT EXISTS idx_premium_orders_provider_order_id
  ON public.premium_orders (provider_order_id);

ALTER TABLE public.premium_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own premium orders" ON public.premium_orders;
CREATE POLICY "Users can view their own premium orders"
ON public.premium_orders
FOR SELECT
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can view all premium orders" ON public.premium_orders;
CREATE POLICY "Admins can view all premium orders"
ON public.premium_orders
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS update_premium_orders_updated_at ON public.premium_orders;
CREATE TRIGGER update_premium_orders_updated_at
BEFORE UPDATE ON public.premium_orders
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.get_active_premium_plan(_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  active_plan_record RECORD;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> _user_id THEN
    RETURN jsonb_build_object('active', false, 'reason', 'Unauthorized');
  END IF;

  SELECT plan_id, expires_at
  INTO active_plan_record
  FROM public.premium_orders
  WHERE user_id = _user_id
    AND status = 'paid'
    AND expires_at > now()
  ORDER BY expires_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('active', false);
  END IF;

  RETURN jsonb_build_object(
    'active', true,
    'plan_id', active_plan_record.plan_id,
    'expires_at', active_plan_record.expires_at
  );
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
  plan_limit INTEGER;
  used_count INTEGER := 0;
  already_contacted BOOLEAN := false;
  remaining_count INTEGER;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> _user_id THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'Unauthorized');
  END IF;

  SELECT plan_id, expires_at
  INTO active_plan_record
  FROM public.premium_orders
  WHERE user_id = _user_id
    AND status = 'paid'
    AND expires_at > now()
  ORDER BY expires_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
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
        'expires_at', active_plan_record.expires_at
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
    'already_contacted', already_contacted
  );
END;
$$;