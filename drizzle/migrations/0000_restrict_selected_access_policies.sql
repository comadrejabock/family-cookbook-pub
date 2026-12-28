DROP POLICY "Authenticated users can view profiles" ON public.profiles;
CREATE POLICY "Authenticated users can view profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'ADMIN'::public.app_role))
);

DROP POLICY "Authenticated users can view books" ON public.book_projects;
CREATE POLICY "Authenticated users can view books"
ON public.book_projects
FOR SELECT
TO authenticated
USING (
  created_by = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'ADMIN'::public.app_role))
);

DROP POLICY "Authenticated users can view book recipes" ON public.book_project_recipes;
CREATE POLICY "Authenticated users can view book recipes"
ON public.book_project_recipes
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.book_projects bp
    WHERE bp.id = book_project_recipes.book_project_id
      AND (
        bp.created_by = (select auth.uid())
        OR (select public.has_role((select auth.uid()), 'ADMIN'::public.app_role))
      )
  )
);

DROP POLICY "Authenticated users can view recipe categories" ON public.recipe_categories;
CREATE POLICY "Authenticated users can view recipe categories"
ON public.recipe_categories
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.recipes r
    WHERE r.id = recipe_categories.recipe_id
      AND r.is_published = true
      AND r.deleted = false
  )
);

DROP POLICY "Authenticated users can view recipe subcategories" ON public.recipe_subcategories;
CREATE POLICY "Authenticated users can view recipe subcategories"
ON public.recipe_subcategories
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.recipes r
    WHERE r.id = recipe_subcategories.recipe_id
      AND r.is_published = true
      AND r.deleted = false
  )
);

DROP POLICY "Anyone authenticated can view votes" ON public.recipe_votes;
CREATE POLICY "Anyone authenticated can view votes"
ON public.recipe_votes
FOR SELECT
TO authenticated
USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.get_recipe_vote_counts(_recipe_id uuid DEFAULT NULL)
RETURNS TABLE (recipe_id uuid, likes_count bigint, dislikes_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    rv.recipe_id,
    COUNT(*) FILTER (WHERE rv.vote = 1)::bigint AS likes_count,
    COUNT(*) FILTER (WHERE rv.vote = -1)::bigint AS dislikes_count
  FROM public.recipe_votes rv
  JOIN public.recipes r ON r.id = rv.recipe_id
  WHERE (_recipe_id IS NULL OR rv.recipe_id = _recipe_id)
    AND r.is_published = true
    AND r.deleted = false
  GROUP BY rv.recipe_id;
$$;

REVOKE ALL ON FUNCTION public.get_recipe_vote_counts(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_recipe_vote_counts(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_recipe_authors(_recipe_id uuid DEFAULT NULL)
RETURNS TABLE (id uuid, name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT p.id, p.name
  FROM public.profiles p
  JOIN public.recipes r ON r.created_by = p.id
  WHERE (_recipe_id IS NULL OR r.id = _recipe_id)
    AND r.is_published = true
    AND r.deleted = false;
$$;

REVOKE ALL ON FUNCTION public.get_recipe_authors(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_recipe_authors(uuid) TO authenticated, service_role;

DROP POLICY "Auth users update dish photos" ON storage.objects;
CREATE POLICY "Auth users update dish photos"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'dish-photos'
  AND owner_id = (select auth.uid()::text)
)
WITH CHECK (
  bucket_id = 'dish-photos'
  AND owner_id = (select auth.uid()::text)
);