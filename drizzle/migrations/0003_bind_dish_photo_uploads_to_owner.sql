DROP POLICY IF EXISTS "Auth users upload dish photos" ON storage.objects;

CREATE POLICY "Auth users upload dish photos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'dish-photos'
  AND owner_id = (select auth.uid()::text)
);