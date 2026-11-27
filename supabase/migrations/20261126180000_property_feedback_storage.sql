CREATE TABLE public.property_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  commenter_name text NOT NULL,
  commenter_avatar_url text,
  comment text NOT NULL CHECK (char_length(btrim(comment)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX property_comments_property_created_idx
  ON public.property_comments(property_id, created_at DESC);

ALTER TABLE public.property_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view property comments"
ON public.property_comments FOR SELECT
USING (true);

CREATE POLICY "Users can insert their own property comments"
ON public.property_comments FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own property comments"
ON public.property_comments FOR DELETE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Admins can delete property comments"
ON public.property_comments FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can view property reports"
ON public.property_reports FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete property reports"
ON public.property_reports FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete property reviews"
ON public.property_reviews FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

GRANT SELECT ON public.property_comments TO anon, authenticated;
GRANT INSERT, DELETE ON public.property_comments TO authenticated;
GRANT DELETE ON public.property_reviews, public.property_reports TO authenticated;
