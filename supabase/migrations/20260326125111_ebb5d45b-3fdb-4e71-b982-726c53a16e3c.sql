-- Add deleted column to all tables for soft delete
ALTER TABLE public.recipes ADD COLUMN IF NOT EXISTS deleted boolean NOT NULL DEFAULT false;
ALTER TABLE public.book_projects ADD COLUMN IF NOT EXISTS deleted boolean NOT NULL DEFAULT false;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS deleted boolean NOT NULL DEFAULT false;
ALTER TABLE public.invitations ADD COLUMN IF NOT EXISTS deleted boolean NOT NULL DEFAULT false;

-- Add reading_comfort to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS reading_comfort text NOT NULL DEFAULT 'normal';