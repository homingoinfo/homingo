ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS phone text;

NOTIFY pgrst, 'reload schema';
