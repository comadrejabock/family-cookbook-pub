DROP POLICY IF EXISTS "Authenticated users can view subcategories" ON public.subcategories;

CREATE POLICY "Authenticated users can view subcategories"
ON public.subcategories
FOR SELECT
TO authenticated
USING (deleted = false);