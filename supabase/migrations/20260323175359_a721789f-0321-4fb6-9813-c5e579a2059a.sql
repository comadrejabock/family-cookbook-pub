
-- Create app_role enum
CREATE TYPE public.app_role AS ENUM ('ADMIN', 'RECIPE_OWNER', 'VIEWER');

-- Create profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role app_role NOT NULL DEFAULT 'VIEWER',
  preferred_lang TEXT NOT NULL DEFAULT 'es' CHECK(preferred_lang IN ('en','es')),
  active BOOLEAN NOT NULL DEFAULT true,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create categories table
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_en TEXT NOT NULL,
  name_es TEXT NOT NULL,
  color_hex TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create recipes table
CREATE TABLE public.recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title_en TEXT,
  title_es TEXT,
  description_en TEXT,
  description_es TEXT,
  ingredients_en TEXT,
  ingredients_es TEXT,
  steps_en TEXT,
  steps_es TEXT,
  notes_en TEXT,
  notes_es TEXT,
  main_language TEXT NOT NULL DEFAULT 'es' CHECK(main_language IN ('en','es')),
  tags TEXT[] DEFAULT '{}',
  dish_photo_url TEXT,
  notebook_photo_urls TEXT[] DEFAULT '{}',
  created_by UUID REFERENCES public.profiles(id),
  updated_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  is_published BOOLEAN DEFAULT true
);

-- Create recipe_categories junction table
CREATE TABLE public.recipe_categories (
  recipe_id UUID REFERENCES public.recipes(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
  PRIMARY KEY (recipe_id, category_id)
);

-- Create book_projects table
CREATE TABLE public.book_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  language TEXT NOT NULL CHECK(language IN ('en','es')),
  cover_image_url TEXT,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create book_project_recipes junction table
CREATE TABLE public.book_project_recipes (
  book_project_id UUID REFERENCES public.book_projects(id) ON DELETE CASCADE,
  recipe_id UUID REFERENCES public.recipes(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  PRIMARY KEY (book_project_id, recipe_id)
);

-- Create invitations table
CREATE TABLE public.invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  role_to_assign app_role NOT NULL,
  invited_by UUID REFERENCES public.profiles(id),
  token TEXT UNIQUE NOT NULL DEFAULT gen_random_uuid()::text,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','ACCEPTED','CANCELLED')),
  created_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ DEFAULT (now() + interval '7 days')
);

-- Create favorites table
CREATE TABLE public.favorites (
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipe_id UUID REFERENCES public.recipes(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (user_id, recipe_id)
);

-- Create storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('dish-photos', 'dish-photos', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('notebook-photos', 'notebook-photos', true);

-- Storage policies
CREATE POLICY "Public read dish photos" ON storage.objects FOR SELECT USING (bucket_id = 'dish-photos');
CREATE POLICY "Auth users upload dish photos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'dish-photos');
CREATE POLICY "Auth users update dish photos" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'dish-photos');
CREATE POLICY "Public read notebook photos" ON storage.objects FOR SELECT USING (bucket_id = 'notebook-photos');
CREATE POLICY "Auth users upload notebook photos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'notebook-photos');

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.book_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.book_project_recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

-- Security definer function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = _user_id AND role = _role
  )
$$;

-- Helper: get user role
CREATE OR REPLACE FUNCTION public.get_user_role(_user_id UUID)
RETURNS app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = _user_id
$$;

-- RLS Policies for profiles
CREATE POLICY "Authenticated users can view profiles" ON public.profiles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (id = auth.uid() OR public.has_role(auth.uid(), 'ADMIN'));
CREATE POLICY "Allow profile creation" ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (id = auth.uid());

-- RLS Policies for categories
CREATE POLICY "Authenticated users can view categories" ON public.categories
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can insert categories" ON public.categories
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'ADMIN'));
CREATE POLICY "Admins can update categories" ON public.categories
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'ADMIN'));
CREATE POLICY "Admins can delete categories" ON public.categories
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'ADMIN'));

-- RLS Policies for recipes
CREATE POLICY "Authenticated users can view published recipes" ON public.recipes
  FOR SELECT TO authenticated USING (is_published = true);
CREATE POLICY "Admins and owners can insert recipes" ON public.recipes
  FOR INSERT TO authenticated WITH CHECK (
    public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'RECIPE_OWNER')
  );
CREATE POLICY "Admins or creators can update recipes" ON public.recipes
  FOR UPDATE TO authenticated USING (
    public.has_role(auth.uid(), 'ADMIN') OR created_by = auth.uid()
  );
CREATE POLICY "Admins or creators can delete recipes" ON public.recipes
  FOR DELETE TO authenticated USING (
    public.has_role(auth.uid(), 'ADMIN') OR created_by = auth.uid()
  );

-- RLS Policies for recipe_categories
CREATE POLICY "Authenticated users can view recipe categories" ON public.recipe_categories
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and owners can insert recipe categories" ON public.recipe_categories
  FOR INSERT TO authenticated WITH CHECK (
    public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'RECIPE_OWNER')
  );
CREATE POLICY "Admins and owners can delete recipe categories" ON public.recipe_categories
  FOR DELETE TO authenticated USING (
    public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'RECIPE_OWNER')
  );

-- RLS Policies for book_projects
CREATE POLICY "Authenticated users can view books" ON public.book_projects
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins or creators can insert books" ON public.book_projects
  FOR INSERT TO authenticated WITH CHECK (
    public.has_role(auth.uid(), 'ADMIN') OR created_by = auth.uid()
  );
CREATE POLICY "Admins or creators can update books" ON public.book_projects
  FOR UPDATE TO authenticated USING (
    public.has_role(auth.uid(), 'ADMIN') OR created_by = auth.uid()
  );
CREATE POLICY "Admins or creators can delete books" ON public.book_projects
  FOR DELETE TO authenticated USING (
    public.has_role(auth.uid(), 'ADMIN') OR created_by = auth.uid()
  );

-- RLS Policies for book_project_recipes
CREATE POLICY "Authenticated users can view book recipes" ON public.book_project_recipes
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Book owners can insert book recipes" ON public.book_project_recipes
  FOR INSERT TO authenticated WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.book_projects bp
      WHERE bp.id = book_project_id
      AND (public.has_role(auth.uid(), 'ADMIN') OR bp.created_by = auth.uid())
    )
  );
CREATE POLICY "Book owners can delete book recipes" ON public.book_project_recipes
  FOR DELETE TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.book_projects bp
      WHERE bp.id = book_project_id
      AND (public.has_role(auth.uid(), 'ADMIN') OR bp.created_by = auth.uid())
    )
  );

-- RLS Policies for invitations
CREATE POLICY "Admins and owners can view invitations" ON public.invitations
  FOR SELECT TO authenticated USING (
    public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'RECIPE_OWNER')
  );
CREATE POLICY "Admins and owners can create invitations" ON public.invitations
  FOR INSERT TO authenticated WITH CHECK (
    public.has_role(auth.uid(), 'ADMIN') OR public.has_role(auth.uid(), 'RECIPE_OWNER')
  );
CREATE POLICY "Admins can manage invitations" ON public.invitations
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'ADMIN'));
CREATE POLICY "Admins can delete invitations" ON public.invitations
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'ADMIN'));

-- RLS Policies for favorites
CREATE POLICY "Users can view own favorites" ON public.favorites
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can add favorites" ON public.favorites
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can remove favorites" ON public.favorites
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Seed categories
INSERT INTO public.categories (name_en, name_es, color_hex) VALUES
  ('Meats', 'Carnes', '#7F1D1D'),
  ('Salads', 'Ensaladas', '#14532D'),
  ('Desserts', 'Postres', '#78350F'),
  ('Soups', 'Sopas', '#1E3A5F'),
  ('Vegetarian', 'Vegetariano', '#3B0764'),
  ('Breads', 'Panes', '#78350F'),
  ('Drinks', 'Bebidas', '#1E3A5F'),
  ('Snacks', 'Aperitivos', '#D96C4A');

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_recipes_updated_at BEFORE UPDATE ON public.recipes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_book_projects_updated_at BEFORE UPDATE ON public.book_projects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
