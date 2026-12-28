// Shared types for live data
export interface Category {
  id: string;
  name_en: string;
  name_es: string;
  color_hex: string | null;
  sort_order: number;
  created_at: string | null;
}

export interface Subcategory {
  id: string;
  category_id: string;
  name_en: string;
  name_es: string;
  position: number;
  created_at: string | null;
  deleted: boolean;
}

export interface RecipeWithCategories {
  id: string;
  title_en: string | null;
  title_es: string | null;
  description_en: string | null;
  description_es: string | null;
  ingredients_en: string | null;
  ingredients_es: string | null;
  steps_en: string | null;
  steps_es: string | null;
  notes_en: string | null;
  notes_es: string | null;
  main_language: string;
  tags: string[] | null;
  dish_photo_url: string | null;
  dish_photo_urls: string[];
  notebook_photo_urls: string[] | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string | null;
  updated_at: string | null;
  is_published: boolean | null;
  categories: string[]; // category ids
  subcategories?: string[]; // subcategory ids
  likes_count?: number;
  dislikes_count?: number;
}

export function getCatTagClass(categories: Category[], catId: string): string {
  const cat = categories.find(c => c.id === catId);
  if (!cat) return 'tag-pantry';
  const name = cat.name_en.toLowerCase();
  if (name.includes('meat')) return 'tag-meats';
  if (name.includes('salad')) return 'tag-salads';
  if (name.includes('dessert') || name.includes('bread')) return 'tag-desserts';
  if (name.includes('soup') || name.includes('drink')) return 'tag-soups';
  if (name.includes('vegetarian')) return 'tag-vegetarian';
  return 'tag-pantry';
}

export function sortCategoriesByOrder(cats: Category[]): Category[] {
  return [...cats].sort((a, b) => a.sort_order - b.sort_order);
}
