BEGIN;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_number text,
  title text NOT NULL,
  property_type text NOT NULL,
  furnishing text,
  tenant_type text DEFAULT 'anyone',
  rent numeric NOT NULL,
  security_deposit numeric,
  city text NOT NULL,
  area text NOT NULL,
  address text,
  bedrooms integer DEFAULT 0,
  bathrooms integer DEFAULT 0,
  sqft integer,
  description text,
  sharing_type text,
  meal_included text,
  room_type text,
  star_rating text,
  plot_area text,
  facing text,
  latitude double precision,
  longitude double precision,
  images text[] DEFAULT '{}',
  videos text[],
  available_date date,
  status text DEFAULT 'active',
  report_count integer DEFAULT 0,
  is_hidden boolean DEFAULT false,
  hidden_reason text,
  views_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT properties_coordinates_valid CHECK (
    (latitude IS NULL AND longitude IS NULL)
    OR (
      latitude BETWEEN -90 AND 90
      AND longitude BETWEEN -180 AND 180
    )
  )
);

ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS id uuid NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS contact_number text,
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS property_type text,
  ADD COLUMN IF NOT EXISTS furnishing text,
  ADD COLUMN IF NOT EXISTS tenant_type text DEFAULT 'anyone',
  ADD COLUMN IF NOT EXISTS rent numeric,
  ADD COLUMN IF NOT EXISTS security_deposit numeric,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS area text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS bedrooms integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS bathrooms integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sqft integer,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS sharing_type text,
  ADD COLUMN IF NOT EXISTS meal_included text,
  ADD COLUMN IF NOT EXISTS room_type text,
  ADD COLUMN IF NOT EXISTS star_rating text,
  ADD COLUMN IF NOT EXISTS plot_area text,
  ADD COLUMN IF NOT EXISTS facing text,
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision,
  ADD COLUMN IF NOT EXISTS images text[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS videos text[],
  ADD COLUMN IF NOT EXISTS available_date date,
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS report_count integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_hidden boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS hidden_reason text,
  ADD COLUMN IF NOT EXISTS views_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.properties
  ALTER COLUMN contact_number DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE contype = 'p'
      AND conrelid = 'public.properties'::regclass
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_pkey PRIMARY KEY (id);
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'properties_coordinates_valid'
      AND conrelid = 'public.properties'::regclass
  ) THEN
    ALTER TABLE public.properties
      ADD CONSTRAINT properties_coordinates_valid CHECK (
        (latitude IS NULL AND longitude IS NULL)
        OR (
          latitude BETWEEN -90 AND 90
          AND longitude BETWEEN -180 AND 180
        )
      );
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS properties_coordinates_idx
  ON public.properties (latitude, longitude)
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL;

ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.properties TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.properties TO authenticated;

DROP POLICY IF EXISTS "Anyone can view properties" ON public.properties;
CREATE POLICY "Anyone can view properties"
  ON public.properties FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Users can create their own properties" ON public.properties;
CREATE POLICY "Users can create their own properties"
  ON public.properties FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own properties" ON public.properties;
CREATE POLICY "Users can update their own properties"
  ON public.properties FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own properties" ON public.properties;
CREATE POLICY "Users can delete their own properties"
  ON public.properties FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can insert any property" ON public.properties;
DROP POLICY IF EXISTS "Admins can update any property" ON public.properties;
DROP POLICY IF EXISTS "Admins can delete any property" ON public.properties;

DO $$
BEGIN
  IF to_regprocedure('public.has_role(uuid, public.app_role)') IS NOT NULL THEN
    EXECUTE $policy$
      CREATE POLICY "Admins can insert any property"
        ON public.properties FOR INSERT
        TO authenticated
        WITH CHECK (public.has_role(auth.uid(), 'admin'))
    $policy$;
    EXECUTE $policy$
      CREATE POLICY "Admins can update any property"
        ON public.properties FOR UPDATE
        TO authenticated
        USING (public.has_role(auth.uid(), 'admin'))
        WITH CHECK (public.has_role(auth.uid(), 'admin'))
    $policy$;
    EXECUTE $policy$
      CREATE POLICY "Admins can delete any property"
        ON public.properties FOR DELETE
        TO authenticated
        USING (public.has_role(auth.uid(), 'admin'))
    $policy$;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS update_properties_updated_at ON public.properties;
CREATE TRIGGER update_properties_updated_at
  BEFORE UPDATE ON public.properties
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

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

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'property-videos',
  'property-videos',
  true,
  10485760,
  ARRAY['video/mp4', 'video/quicktime', 'video/webm']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public can view property videos" ON storage.objects;
CREATE POLICY "Public can view property videos"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'property-videos');

DROP POLICY IF EXISTS "Users can upload property videos to their folder" ON storage.objects;
CREATE POLICY "Users can upload property videos to their folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'property-videos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can delete their property videos" ON storage.objects;
CREATE POLICY "Users can delete their property videos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'property-videos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

ALTER ROLE authenticator SET pgrst.db_schemas = 'public, storage, graphql_public';
NOTIFY pgrst, 'reload config';
NOTIFY pgrst, 'reload schema';

COMMIT;
