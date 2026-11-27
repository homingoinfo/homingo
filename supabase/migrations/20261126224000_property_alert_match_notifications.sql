CREATE OR REPLACE FUNCTION public.notify_matching_property_alerts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_alert public.property_alerts%ROWTYPE;
  v_alert_bhk integer;
  v_property_type text;
  v_bhk_matches boolean;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
      RETURN NEW;
    END IF;
  END IF;

  IF lower(coalesce(NEW.status, 'active')) <> 'active' THEN
    RETURN NEW;
  END IF;

  v_property_type := lower(trim(coalesce(NEW.property_type, '')));

  FOR v_alert IN
    SELECT alert.*
    FROM public.property_alerts AS alert
    WHERE alert.is_active
      AND alert.user_id <> NEW.user_id
      AND (
        concat_ws(', ', NEW.area, NEW.address, NEW.city) ILIKE '%' || trim(alert.location) || '%'
        OR NEW.area ILIKE '%' || trim(alert.location) || '%'
        OR NEW.address ILIKE '%' || trim(alert.location) || '%'
        OR NEW.city ILIKE '%' || trim(alert.location) || '%'
      )
      AND (alert.min_budget IS NULL OR NEW.rent >= alert.min_budget)
      AND (alert.max_budget IS NULL OR NEW.rent <= alert.max_budget)
      AND (
        alert.property_type IS NULL
        OR CASE lower(trim(alert.property_type))
          WHEN 'apartment' THEN v_property_type IN ('apartment', 'house', '1bhk', '2bhk', '3bhk', '4bhk')
          WHEN 'house' THEN v_property_type IN ('apartment', 'house', '1bhk', '2bhk', '3bhk', '4bhk')
          ELSE v_property_type = lower(trim(alert.property_type))
        END
      )
      AND (
        alert.start_date IS NULL
        OR (NEW.available_date IS NOT NULL AND NEW.available_date >= alert.start_date)
      )
      AND (
        alert.end_date IS NULL
        OR (NEW.available_date IS NOT NULL AND NEW.available_date <= alert.end_date)
      )
  LOOP
    v_alert_bhk := NULL;
    v_bhk_matches := true;

    IF upper(trim(coalesce(v_alert.bhk_type, ''))) ~ '^[0-9]+\+?BHK$' THEN
      v_alert_bhk := substring(upper(trim(v_alert.bhk_type)) FROM '^[0-9]+')::integer;
      IF v_alert_bhk >= 4 THEN
        v_bhk_matches :=
          coalesce(NEW.bedrooms, 0) >= 4
          OR v_property_type ~ '^([4-9]|[1-9][0-9]+)bhk$';
      ELSE
        v_bhk_matches :=
          coalesce(NEW.bedrooms, 0) = v_alert_bhk
          OR v_property_type = v_alert_bhk::text || 'bhk';
      END IF;
    END IF;

    IF v_bhk_matches THEN
      INSERT INTO public.user_notifications (user_id, title, body, data)
      VALUES (
        v_alert.user_id,
        'New property matches your alert',
        format(
          '%s in %s, %s is listed for ₹%s.',
          NEW.title,
          NEW.area,
          NEW.city,
          trim(to_char(NEW.rent, 'FM999,999,999,999'))
        ),
        jsonb_build_object(
          'type', 'property_alert_match',
          'property_id', NEW.id,
          'alert_id', v_alert.id
        )
      );

      UPDATE public.property_alerts
      SET matches_found = matches_found + 1,
          last_checked = now(),
          updated_at = now()
      WHERE id = v_alert.id;
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;

CREATE TRIGGER notify_matching_property_alerts
AFTER INSERT OR UPDATE OF status ON public.properties
FOR EACH ROW
EXECUTE FUNCTION public.notify_matching_property_alerts();
