ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS location text,
ADD COLUMN IF NOT EXISTS bio text;

UPDATE public.profiles AS profile
SET user_id = auth_user.id
FROM auth.users AS auth_user
WHERE profile.user_id IS NULL
  AND profile.id::text = auth_user.id::text;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_user_id_key
ON public.profiles (user_id);

NOTIFY pgrst, 'reload schema';
