CREATE OR REPLACE FUNCTION public.notify_users_of_new_properties()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF lower(coalesce(NEW.status, 'active')) <> 'active' THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.user_notifications (user_id, title, body, data)
  SELECT
    account.id,
    'New property available',
    format(
      '%s in %s, %s is available for ₹%s.',
      NEW.title,
      NEW.area,
      NEW.city,
      trim(to_char(NEW.rent, 'FM999,999,999,999'))
    ),
    jsonb_build_object(
      'type', 'property_new',
      'property_id', NEW.id,
      'property_type', NEW.property_type,
      'city', NEW.city,
      'area', NEW.area
    )
  FROM auth.users AS account
  WHERE account.id <> NEW.user_id
    AND NOT EXISTS (
      SELECT 1
      FROM public.user_notifications AS notification
      WHERE notification.user_id = account.id
        AND notification.data ->> 'type' = 'property_alert_match'
        AND notification.data ->> 'property_id' = NEW.id::text
    );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS z_notify_users_of_new_properties ON public.properties;
CREATE TRIGGER z_notify_users_of_new_properties
AFTER INSERT ON public.properties
FOR EACH ROW
EXECUTE FUNCTION public.notify_users_of_new_properties();
