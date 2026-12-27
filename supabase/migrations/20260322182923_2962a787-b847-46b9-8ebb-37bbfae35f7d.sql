CREATE TABLE public.admin_promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  image_url text,
  link_url text,
  placement text NOT NULL DEFAULT 'homepage_featured',
  row_position integer DEFAULT 1,
  column_position integer DEFAULT 1,
  display_order integer DEFAULT 0,
  display_days integer NOT NULL DEFAULT 7,
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_promotions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage all promotions" ON public.admin_promotions
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can view active promotions" ON public.admin_promotions
  FOR SELECT TO public USING (is_active = true AND expires_at > now() AND starts_at <= now());