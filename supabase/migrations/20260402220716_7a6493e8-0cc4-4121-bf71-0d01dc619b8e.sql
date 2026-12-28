
-- Create subcategories table
CREATE TABLE public.subcategories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  name_en text NOT NULL,
  name_es text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  deleted boolean NOT NULL DEFAULT false
);

ALTER TABLE public.subcategories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view subcategories"
  ON public.subcategories FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins can insert subcategories"
  ON public.subcategories FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'ADMIN'::app_role));

CREATE POLICY "Admins can update subcategories"
  ON public.subcategories FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'ADMIN'::app_role));

CREATE POLICY "Admins can delete subcategories"
  ON public.subcategories FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'ADMIN'::app_role));

-- Create recipe_subcategories junction table
CREATE TABLE public.recipe_subcategories (
  recipe_id uuid NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  subcategory_id uuid NOT NULL REFERENCES public.subcategories(id) ON DELETE CASCADE,
  PRIMARY KEY (recipe_id, subcategory_id)
);

ALTER TABLE public.recipe_subcategories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view recipe subcategories"
  ON public.recipe_subcategories FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins and owners can insert recipe subcategories"
  ON public.recipe_subcategories FOR INSERT TO authenticated
  WITH CHECK (
    has_role(auth.uid(), 'ADMIN'::app_role)
    OR has_role(auth.uid(), 'RECIPE_OWNER'::app_role)
  );

CREATE POLICY "Admins and owners can delete recipe subcategories"
  ON public.recipe_subcategories FOR DELETE TO authenticated
  USING (
    has_role(auth.uid(), 'ADMIN'::app_role)
    OR has_role(auth.uid(), 'RECIPE_OWNER'::app_role)
  );

-- Seed subcategories for Carnes (d25db5b3-dbab-4819-9e13-8f41c63ce646)
INSERT INTO public.subcategories (category_id, name_es, name_en, position) VALUES
  ('d25db5b3-dbab-4819-9e13-8f41c63ce646', 'Carne de vaca', 'Beef', 1),
  ('d25db5b3-dbab-4819-9e13-8f41c63ce646', 'Pollo', 'Chicken', 2),
  ('d25db5b3-dbab-4819-9e13-8f41c63ce646', 'Cerdo', 'Pork', 3),
  ('d25db5b3-dbab-4819-9e13-8f41c63ce646', 'Ovino', 'Lamb', 4),
  ('d25db5b3-dbab-4819-9e13-8f41c63ce646', 'Otro', 'Other', 5);

-- Seed subcategories for Pasta (7c40ced5-ab9c-453b-b91f-84181f2d8c13)
INSERT INTO public.subcategories (category_id, name_es, name_en, position) VALUES
  ('7c40ced5-ab9c-453b-b91f-84181f2d8c13', 'Fresca', 'Fresh', 1),
  ('7c40ced5-ab9c-453b-b91f-84181f2d8c13', 'Seca', 'Dry', 2);

-- Seed subcategories for Arroz (5e8270ef-872a-4577-b141-6a9f8c7d9d2b)
INSERT INTO public.subcategories (category_id, name_es, name_en, position) VALUES
  ('5e8270ef-872a-4577-b141-6a9f8c7d9d2b', 'Rissoto', 'Risotto', 1),
  ('5e8270ef-872a-4577-b141-6a9f8c7d9d2b', 'Pilaf', 'Pilaf', 2),
  ('5e8270ef-872a-4577-b141-6a9f8c7d9d2b', 'Otros', 'Other', 3);

-- Seed subcategories for Tartas (b0b6c1e2-b58b-476c-b089-cdeb56a0e831)
INSERT INTO public.subcategories (category_id, name_es, name_en, position) VALUES
  ('b0b6c1e2-b58b-476c-b089-cdeb56a0e831', 'Saladas', 'Savory', 1),
  ('b0b6c1e2-b58b-476c-b089-cdeb56a0e831', 'Dulces', 'Sweet', 2);

-- Fix category English names to match spec
UPDATE public.categories SET name_en = 'Appetizers' WHERE id = 'f840c0d5-520b-4dcc-8616-fb2b16a1d401';
UPDATE public.categories SET name_en = 'Starters' WHERE id = 'b9f9d664-5526-40f3-a433-0482229baa66';
UPDATE public.categories SET name_en = 'Potatoes' WHERE id = '1cb887b7-aeea-4cbe-9e96-1807cc7f9ae2';
UPDATE public.categories SET name_en = 'Dressings & Sauces' WHERE id = 'af0fa300-9e12-46cf-8380-7f468fbce82e';
UPDATE public.categories SET name_en = 'Tea' WHERE id = 'a532559c-8779-41b0-87cc-e6180dd97720';
UPDATE public.categories SET name_en = 'Doughs' WHERE id = '88f8cf76-2d25-4f4e-939c-67b9cb823e32';
