  ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Homingo users can view own profile by user_id"
ON public.profiles;
CREATE POLICY "Homingo users can view own profile by user_id"
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Homingo users can insert own profile by user_id"
ON public.profiles;
CREATE POLICY "Homingo users can insert own profile by user_id"
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Homingo users can update own profile by user_id"
ON public.profiles;
CREATE POLICY "Homingo users can update own profile by user_id"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);
