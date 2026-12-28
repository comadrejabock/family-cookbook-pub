
-- Add dish_photo_urls array column
ALTER TABLE public.recipes ADD COLUMN IF NOT EXISTS dish_photo_urls text[] NOT NULL DEFAULT '{}';

-- Migrate existing dish_photo_url into dish_photo_urls
UPDATE public.recipes 
SET dish_photo_urls = ARRAY[dish_photo_url]
WHERE dish_photo_url IS NOT NULL AND dish_photo_url != '' AND dish_photo_urls = '{}';

-- Create recipe_votes table
CREATE TABLE public.recipe_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id uuid NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  vote smallint NOT NULL CHECK (vote IN (1, -1)),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (recipe_id, user_id)
);

ALTER TABLE public.recipe_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can view votes"
  ON public.recipe_votes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert own vote"
  ON public.recipe_votes FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own vote"
  ON public.recipe_votes FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can delete own vote"
  ON public.recipe_votes FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Index for fast aggregation
CREATE INDEX idx_recipe_votes_recipe_id ON public.recipe_votes(recipe_id);
CREATE INDEX idx_recipe_votes_vote ON public.recipe_votes(recipe_id, vote);
