CREATE TABLE public.property_reviews (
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

ALTER TABLE public.property_reviews ENABLE ROW LEVEL SECURITY;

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

GRANT SELECT ON public.property_reviews TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.property_reviews TO authenticated;

CREATE TRIGGER update_property_reviews_updated_at
BEFORE UPDATE ON public.property_reviews
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
