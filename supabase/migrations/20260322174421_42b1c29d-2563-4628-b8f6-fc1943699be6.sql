
CREATE TABLE public.featured_properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  display_order integer NOT NULL DEFAULT 0,
  row_position integer DEFAULT 1,
  column_position integer DEFAULT 1,
  is_active boolean NOT NULL DEFAULT true,
  source text NOT NULL DEFAULT 'admin',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(property_id)
);

ALTER TABLE public.featured_properties ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active featured properties"
  ON public.featured_properties FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admins can manage featured properties"
  ON public.featured_properties FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));
