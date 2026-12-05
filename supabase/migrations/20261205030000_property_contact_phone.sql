ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS contact_phone text;

COMMENT ON COLUMN public.properties.contact_phone IS
  'Public contact number explicitly supplied for this property listing.';

NOTIFY pgrst, 'reload schema';
