ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS videos text[];

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'property-videos',
  'property-videos',
  true,
  10485760,
  ARRAY['video/mp4', 'video/quicktime', 'video/webm']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "Public can view property videos"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (bucket_id = 'property-videos');

CREATE POLICY "Users can upload property videos to their folder"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'property-videos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can delete their property videos"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'property-videos'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
