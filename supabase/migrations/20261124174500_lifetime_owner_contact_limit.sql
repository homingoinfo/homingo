INSERT INTO public.admin_premium_settings (setting_key, setting_value)
VALUES ('free_contact_limit', '2')
ON CONFLICT (setting_key) DO UPDATE
SET setting_value = EXCLUDED.setting_value,
    updated_at = now();

CREATE OR REPLACE FUNCTION public.get_total_contact_count(_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> _user_id THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN (
    SELECT COUNT(DISTINCT properties.user_id)::integer
    FROM public.tenant_contacts
    JOIN public.properties ON properties.id = tenant_contacts.property_id
    WHERE tenant_contacts.user_id = _user_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_total_contact_count(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_total_contact_count(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.record_premium_contact(_user_id uuid, _property_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  property_owner_id uuid;
  plan_limit integer := 2;
  used_count integer := 0;
  already_contacted boolean := false;
  premium_active boolean := false;
  global_free boolean := false;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> _user_id THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'Unauthorized');
  END IF;

  PERFORM 1
  FROM auth.users
  WHERE id = _user_id
  FOR UPDATE;

  SELECT user_id
  INTO property_owner_id
  FROM public.properties
  WHERE id = _property_id;

  IF property_owner_id IS NULL THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'Property not found');
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.admin_premium_settings
    WHERE setting_key = 'global_free_premium'
      AND setting_value = 'true'
  )
  INTO global_free;

  SELECT EXISTS (
    SELECT 1
    FROM public.premium_orders
    WHERE user_id = _user_id
      AND status = 'paid'
      AND plan_id = 'pro'
      AND expires_at > now()
      AND is_paused = false
  )
  INTO premium_active;

  SELECT EXISTS (
    SELECT 1
    FROM public.tenant_contacts
    JOIN public.properties ON properties.id = tenant_contacts.property_id
    WHERE tenant_contacts.user_id = _user_id
      AND properties.user_id = property_owner_id
  )
  INTO already_contacted;

  IF premium_active OR global_free THEN
    IF NOT already_contacted THEN
      INSERT INTO public.tenant_contacts (user_id, property_id)
      VALUES (_user_id, _property_id)
      ON CONFLICT (user_id, property_id, contacted_at) DO NOTHING;
    END IF;

    RETURN jsonb_build_object(
      'allowed', true,
      'reason', 'Premium access granted',
      'plan_id', 'pro',
      'limit', NULL,
      'used', NULL,
      'remaining', NULL
    );
  END IF;

  SELECT CASE
    WHEN setting_value ~ '^[0-9]+$' THEN setting_value::integer
    ELSE 2
  END
  INTO plan_limit
  FROM public.admin_premium_settings
  WHERE setting_key = 'free_contact_limit';

  plan_limit := COALESCE(plan_limit, 2);

  SELECT COUNT(DISTINCT properties.user_id)::integer
  INTO used_count
  FROM public.tenant_contacts
  JOIN public.properties ON properties.id = tenant_contacts.property_id
  WHERE tenant_contacts.user_id = _user_id;

  IF NOT already_contacted AND used_count >= plan_limit THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'Free owner contact limit reached',
      'plan_id', 'free',
      'limit', plan_limit,
      'used', used_count,
      'remaining', 0
    );
  END IF;

  IF NOT already_contacted THEN
    INSERT INTO public.tenant_contacts (user_id, property_id)
    VALUES (_user_id, _property_id)
    ON CONFLICT (user_id, property_id, contacted_at) DO NOTHING;
    used_count := used_count + 1;
  END IF;

  RETURN jsonb_build_object(
    'allowed', true,
    'reason', 'Free owner contact granted',
    'plan_id', 'free',
    'limit', plan_limit,
    'used', used_count,
    'remaining', GREATEST(plan_limit - used_count, 0)
  );
END;
$$;
