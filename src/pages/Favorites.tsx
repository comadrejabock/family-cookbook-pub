import { useState, useEffect } from 'react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import RecipeCard from '@/components/RecipeCard';
import { Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import type { RecipeWithCategories, Category } from '@/lib/types';

export default function FavoritesPage() {
  const { t, lang } = useI18n();
  const { profile } = useAuth();
  const [recipes, setRecipes] = useState<RecipeWithCategories[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFavorites();
  }, [profile]);

  const fetchFavorites = async () => {
    if (!profile) return;
    setLoading(true);
    const [favsRes, catsRes] = await Promise.all([
      supabase.from('favorites').select('recipe_id, recipes(*, recipe_categories(category_id))').eq('user_id', profile.id),
      supabase.from('categories').select('*').eq('deleted', false),
    ]);
    if (favsRes.data) {
      const mapped: RecipeWithCategories[] = favsRes.data
        .filter((f: any) => f.recipes && !f.recipes.deleted)
        .map((f: any) => ({
          ...f.recipes,
          categories: (f.recipes.recipe_categories || []).map((rc: any) => rc.category_id),
        }));
      setRecipes(mapped);
      setFavoriteIds(new Set(mapped.map(r => r.id)));
    }
    if (catsRes.data) setCategories(catsRes.data as Category[]);
    setLoading(false);
  };

  const toggleFavorite = async (recipeId: string) => {
    if (!profile) return;
    const isFav = favoriteIds.has(recipeId);
    setFavoriteIds(prev => {
      const next = new Set(prev);
      if (isFav) next.delete(recipeId); else next.add(recipeId);
      return next;
    });
    setRecipes(prev => isFav ? prev.filter(r => r.id !== recipeId) : prev);
    if (isFav) {
      await supabase.from('favorites').delete().eq('user_id', profile.id).eq('recipe_id', recipeId);
    } else {
      await supabase.from('favorites').insert({ user_id: profile.id, recipe_id: recipeId });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-8">
        <Heart className="h-6 w-6 text-accent" />
        <h1 className="font-heading text-3xl font-bold text-primary">{t('favorites')}</h1>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2].map(i => (
            <div key={i} className="bg-card rounded-2xl border border-border overflow-hidden">
              <Skeleton className="aspect-[4/3] w-full" />
              <div className="p-4 space-y-2"><Skeleton className="h-5 w-3/4" /><Skeleton className="h-4 w-1/2" /></div>
            </div>
          ))}
        </div>
      ) : recipes.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {recipes.map(recipe => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              categories={categories}
              isFavorited={favoriteIds.has(recipe.id)}
              onToggleFavorite={() => toggleFavorite(recipe.id)}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-16">
          <span className="text-5xl mb-4 block">💛</span>
          <p className="text-muted-foreground mb-4">{t('empty_favorites')}</p>
          <Link to="/">
            <Button className="bg-primary text-primary-foreground rounded-xl">{t('explore_recipes')}</Button>
          </Link>
        </div>
      )}
    </div>
  );
}
