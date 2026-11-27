ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS views_count integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.increment_property_view(_property_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  updated_views integer;
BEGIN
  UPDATE public.properties
  SET views_count = views_count + 1
  WHERE id = _property_id
    AND status = 'active'
  RETURNING views_count INTO updated_views;

  RETURN updated_views;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_property_view(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_property_view(uuid) TO anon, authenticated;
