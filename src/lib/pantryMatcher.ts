export interface RecipeMatch {
  recipeId: string;
  title: string;
  dishPhotoUrl?: string;
  score: number;
  totalIngredients: number;
  missingIngredients: string[];
  tier: 'READY' | 'ALMOST' | 'STORE_RUN' | 'NO_MATCH';
}

export function normalizeIngredient(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\d+[\d/.,]*\s*/g, '')
    .replace(/\b(cups?|tbsp?|tsp?|oz|lb|kg|g|ml|l|tazas?|cucharadas?|cucharitas?|gramos?|litros?)\b/g, '')
    .replace(/[^a-z\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchRecipesToPantry(
  recipes: Array<{
    id: string;
    title_en: string | null;
    title_es: string | null;
    ingredients_en: string | null;
    ingredients_es: string | null;
    dish_photo_url?: string | null;
  }>,
  pantryItems: string[],
  lang: 'en' | 'es'
): RecipeMatch[] {
  const normalizedPantry = pantryItems.map(normalizeIngredient).filter(Boolean);

  return recipes
    .map(recipe => {
      const rawIngredients = lang === 'en'
        ? (recipe.ingredients_en || recipe.ingredients_es || '')
        : (recipe.ingredients_es || recipe.ingredients_en || '');

      const ingredientLines = rawIngredients.split('\n').map(s => s.trim()).filter(Boolean);
      const totalIngredients = ingredientLines.length;
      if (totalIngredients === 0) return null;

      const missingIngredients = ingredientLines.filter(line => {
        const normalized = normalizeIngredient(line);
        return !normalizedPantry.some(p => normalized.includes(p) || p.includes(normalized));
      });

      const matchCount = totalIngredients - missingIngredients.length;
      const score = Math.round((matchCount / totalIngredients) * 100);

      let tier: RecipeMatch['tier'];
      if (missingIngredients.length === 0) tier = 'READY';
      else if (missingIngredients.length <= 2) tier = 'ALMOST';
      else if (matchCount > 0) tier = 'STORE_RUN';
      else tier = 'NO_MATCH';

      return {
        recipeId: recipe.id,
        title: lang === 'en' ? (recipe.title_en || recipe.title_es || '') : (recipe.title_es || recipe.title_en || ''),
        dishPhotoUrl: recipe.dish_photo_url || undefined,
        score,
        totalIngredients,
        missingIngredients,
        tier,
      };
    })
    .filter((r): r is NonNullable<typeof r> & RecipeMatch => r !== null && r.tier !== 'NO_MATCH')
    .sort((a, b) => b.score - a.score);
}
