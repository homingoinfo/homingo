ALTER TABLE public.admin_promotions
  ADD COLUMN IF NOT EXISTS image_urls text[] NOT NULL DEFAULT '{}';

UPDATE public.admin_promotions
SET image_urls = ARRAY[image_url]
WHERE image_url IS NOT NULL
  AND cardinality(image_urls) = 0;

DROP POLICY IF EXISTS "Admins can upload promotion images" ON storage.objects;
CREATE POLICY "Admins can upload promotion images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'avatars'
  AND name LIKE 'promotions/%'
  AND public.has_role(auth.uid(), 'admin'::app_role)
);

DROP POLICY IF EXISTS "Admins can update promotion images" ON storage.objects;
CREATE POLICY "Admins can update promotion images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'avatars'
  AND name LIKE 'promotions/%'
  AND public.has_role(auth.uid(), 'admin'::app_role)
)
WITH CHECK (
  bucket_id = 'avatars'
  AND name LIKE 'promotions/%'
  AND public.has_role(auth.uid(), 'admin'::app_role)
);

DROP POLICY IF EXISTS "Admins can delete promotion images" ON storage.objects;
CREATE POLICY "Admins can delete promotion images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'avatars'
  AND name LIKE 'promotions/%'
  AND public.has_role(auth.uid(), 'admin'::app_role)
);
