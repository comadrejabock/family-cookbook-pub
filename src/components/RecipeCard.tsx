import PrivatePhoto from '@/components/PrivatePhoto';
import { useI18n } from '@/lib/i18n';
import { Heart, ThumbsUp, ThumbsDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { RecipeWithCategories, Category } from '@/lib/types';
import { getCatTagClass } from '@/lib/types';
import logoFallback from '@/assets/logo-fallback.png';

interface RecipeCardProps {
  recipe: RecipeWithCategories;
  categories: Category[];
  isFavorited: boolean;
  onToggleFavorite: () => void;
  createdByName?: string;
}

export default function RecipeCard({ recipe, categories, isFavorited, onToggleFavorite, createdByName }: RecipeCardProps) {
  const { lang, t } = useI18n();

  const title = lang === 'en' ? (recipe.title_en || recipe.title_es) : (recipe.title_es || recipe.title_en);
  const description = lang === 'en' ? (recipe.description_en || recipe.description_es) : (recipe.description_es || recipe.description_en);
  const year = recipe.created_at ? new Date(recipe.created_at).getFullYear() : '';

  const byLine = createdByName
    ? t('added_by', { name: createdByName, year: String(year) })
    : year
      ? (lang === 'es' ? `Añadida en ${year}` : `Added in ${year}`)
      : '';

  const dishPhotos = recipe.dish_photo_urls?.length ? recipe.dish_photo_urls : (recipe.dish_photo_url ? [recipe.dish_photo_url] : []);
  const thumbnailUrl = dishPhotos[0] || null;
  const likes = recipe.likes_count || 0;
  const dislikes = recipe.dislikes_count || 0;

  return (
    <Link to={`/recipes/${recipe.id}`} className="recipe-card block group">
      <div className="relative aspect-[4/3] overflow-hidden rounded-t-2xl bg-muted">
        {thumbnailUrl ? (
          <PrivatePhoto
            src={thumbnailUrl}
            alt={title || ''}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-muted/60">
            <PrivatePhoto src={logoFallback} alt="" className="w-2/5 max-w-[120px] opacity-30 object-contain" loading="lazy" />
          </div>
        )}
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleFavorite();
          }}
          className="absolute top-3 right-3 p-1.5 rounded-full bg-card/80 backdrop-blur-sm hover:bg-card transition-colors"
        >
          <Heart className={`h-4 w-4 transition-colors ${isFavorited ? 'fill-accent text-accent' : 'text-muted-foreground'}`} />
        </button>
      </div>

      <div className="p-4 space-y-2">
        <h3 className="font-heading font-semibold text-primary text-base leading-tight line-clamp-2">{title}</h3>

        <div className="flex flex-wrap gap-1.5">
          {recipe.categories.map(catId => {
            const cat = categories.find(c => c.id === catId);
            if (!cat) return null;
            const name = lang === 'en' ? cat.name_en : cat.name_es;
            return (
              <span key={catId} className={`tag-pill ${getCatTagClass(categories, catId)}`}>{name}</span>
            );
          })}
        </div>

        {description && <p className="text-sm text-muted-foreground line-clamp-1">{description}</p>}

        <div className="flex items-center justify-between">
          {byLine && (
            <p className="text-xs text-muted-foreground">{byLine}</p>
          )}
          {(likes > 0 || dislikes > 0) && (
            <span className="text-xs text-muted-foreground/60 flex items-center gap-1.5 ml-auto">
              <ThumbsUp className="h-3 w-3" />{likes}
              <ThumbsDown className="h-3 w-3 ml-1" />{dislikes}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
