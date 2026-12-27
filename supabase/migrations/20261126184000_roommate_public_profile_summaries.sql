CREATE OR REPLACE FUNCTION public.get_roommate_public_profile_summaries(_user_ids uuid[])
RETURNS TABLE (user_id uuid, name text, avatar_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT profile.user_id, profile.name, profile.avatar_url
  FROM public.profiles AS profile
  WHERE profile.user_id = ANY(COALESCE(_user_ids, ARRAY[]::uuid[]))
    AND EXISTS (
      SELECT 1
      FROM public.properties AS property
      WHERE property.user_id = profile.user_id
        AND property.property_type = 'roommate'
        AND COALESCE(property.status, 'active') = 'active'
        AND COALESCE(property.is_hidden, false) = false
    );
$$;

REVOKE ALL ON FUNCTION public.get_roommate_public_profile_summaries(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_roommate_public_profile_summaries(uuid[]) TO anon, authenticated;
