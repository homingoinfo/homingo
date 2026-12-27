INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Admins can upload notification images" ON storage.objects;
CREATE POLICY "Admins can upload notification images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'avatars'
  AND name LIKE 'notifications/%'
  AND (
    public.has_role(auth.uid(), 'admin')
    OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com'
  )
);

DROP POLICY IF EXISTS "Admins can update notification images" ON storage.objects;
CREATE POLICY "Admins can update notification images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'avatars'
  AND name LIKE 'notifications/%'
  AND (
    public.has_role(auth.uid(), 'admin')
    OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com'
  )
)
WITH CHECK (
  bucket_id = 'avatars'
  AND name LIKE 'notifications/%'
  AND (
    public.has_role(auth.uid(), 'admin')
    OR lower(auth.jwt() ->> 'email') = 'matakechannappa9611@gmail.com'
  )
);
