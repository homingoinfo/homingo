ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS profile_completed boolean NOT NULL DEFAULT false;

UPDATE public.profiles AS profile
SET profile_completed = true
WHERE NULLIF(BTRIM(profile.name), '') IS NOT NULL
  AND NULLIF(BTRIM(profile.phone), '') IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM public.user_roles AS user_role
    WHERE user_role.user_id = profile.user_id
      AND user_role.role IN ('tenant', 'broker', 'agent')
  );
