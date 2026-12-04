DO $$
BEGIN
  IF to_regtype('public.report_reason') IS NULL THEN
    EXECUTE 'CREATE TYPE public.report_reason AS ENUM (''broker'', ''fake_price'', ''already_rented'', ''spam'', ''misleading_photos'', ''wrong_location'', ''other'')';
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.property_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reviewer_name text NOT NULL,
  reviewer_avatar_url text,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL CHECK (char_length(btrim(comment)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT property_reviews_property_user_key UNIQUE (property_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.property_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  commenter_name text NOT NULL,
  commenter_avatar_url text,
  comment text NOT NULL CHECK (char_length(btrim(comment)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS property_comments_property_created_idx
  ON public.property_comments(property_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.property_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason public.report_reason NOT NULL,
  details text,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT property_reports_property_id_reporter_id_key UNIQUE (property_id, reporter_id)
);

ALTER TABLE public.property_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view property reviews"
ON public.property_reviews
FOR SELECT
USING (true);

CREATE POLICY "Users can insert their own property reviews"
ON public.property_reviews
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own property reviews"
ON public.property_reviews
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own property reviews"
ON public.property_reviews
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Primary admin can delete property reviews"
ON public.property_reviews
FOR DELETE
TO authenticated
USING (lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

CREATE POLICY "Anyone can view property comments"
ON public.property_comments
FOR SELECT
USING (true);

CREATE POLICY "Users can insert their own property comments"
ON public.property_comments
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own property comments"
ON public.property_comments
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Primary admin can delete property comments"
ON public.property_comments
FOR DELETE
TO authenticated
USING (lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

CREATE POLICY "Users can submit property reports"
ON public.property_reports
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "Primary admin can view property reports"
ON public.property_reports
FOR SELECT
TO authenticated
USING (lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

CREATE POLICY "Primary admin can delete property reports"
ON public.property_reports
FOR DELETE
TO authenticated
USING (lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com');

REVOKE ALL ON public.property_reviews, public.property_comments, public.property_reports FROM PUBLIC, anon;
GRANT SELECT ON public.property_reviews, public.property_comments TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.property_reviews TO authenticated;
GRANT INSERT, DELETE ON public.property_comments TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.property_reports TO authenticated;
