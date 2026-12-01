CREATE TABLE IF NOT EXISTS public.property_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  requirement text NOT NULL,
  location text NOT NULL,
  min_budget numeric,
  max_budget numeric,
  bhk_type text,
  property_type text,
  start_date date,
  end_date date,
  is_active boolean NOT NULL DEFAULT true,
  last_checked timestamptz,
  matches_found integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.property_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage their own alerts" ON public.property_alerts;
CREATE POLICY "Users can manage their own alerts"
ON public.property_alerts
FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

REVOKE ALL ON public.property_alerts FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.property_alerts TO authenticated;
