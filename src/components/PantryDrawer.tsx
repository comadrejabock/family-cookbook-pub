import PrivatePhoto from '@/components/PrivatePhoto';
import { useState, useCallback } from 'react';
import { X, Search, Check, Zap, ShoppingCart } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { matchRecipesToPantry, RecipeMatch } from '@/lib/pantryMatcher';
import { Button } from '@/components/ui/button';
import type { RecipeWithCategories } from '@/lib/types';

interface PantryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  recipes: RecipeWithCategories[];
  onViewAll: (matchedRecipeIds: string[]) => void;
}

export default function PantryDrawer({ isOpen, onClose, recipes, onViewAll }: PantryDrawerProps) {
  const { t, lang } = useI18n();
  const [items, setItems] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [showStoreRun, setShowStoreRun] = useState(false);

  const addItem = useCallback((value: string) => {
    const trimmed = value.trim();
    if (trimmed && !items.includes(trimmed)) {
      setItems(prev => [...prev, trimmed]);
    }
    setInputValue('');
  }, [items]);

  const removeItem = (item: string) => {
    setItems(prev => prev.filter(i => i !== item));
  };

  const matches = items.length > 0
    ? matchRecipesToPantry(recipes, items, lang)
    : [];

  const readyRecipes = matches.filter(m => m.tier === 'READY');
  const almostRecipes = matches.filter(m => m.tier === 'ALMOST');
  const storeRunRecipes = matches.filter(m => m.tier === 'STORE_RUN');

  const handleViewAll = () => {
    const readyAndAlmostIds = matches
      .filter(m => m.tier === 'READY' || m.tier === 'ALMOST')
      .map(m => m.recipeId);
    onViewAll(readyAndAlmostIds);
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-foreground/40 z-50" onClick={onClose} />
      <div className="fixed top-0 right-0 h-full w-full max-w-md bg-background z-50 shadow-2xl flex flex-col pantry-drawer overflow-hidden">
        <div className="p-6 pb-4 border-b border-border">
          <div className="flex items-center justify-between mb-1">
            <h2 className="font-heading text-2xl font-bold text-primary">{t('pantry_title')}</h2>
            <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
          </div>
          <p className="text-sm text-muted-foreground">{t('pantry_subtitle')}</p>
        </div>

        <div className="px-6 pt-4 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addItem(inputValue); }
              }}
              placeholder={t('pantry_input_placeholder')}
              className="w-full pl-10 pr-4 py-2.5 bg-card border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          {items.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {items.map(item => (
                <span key={item} className="pantry-pill">{item}<button onClick={() => removeItem(item)}><X className="h-3 w-3" /></button></span>
              ))}
            </div>
          )}
          {items.length > 0 && (
            <button onClick={() => setItems([])} className="text-xs text-muted-foreground hover:text-foreground">{t('pantry_clear')}</button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
          {items.length === 0 && (
            <div className="text-center py-12"><span className="text-5xl mb-4 block">🧑‍🍳</span><p className="text-muted-foreground text-sm">{t('pantry_empty')}</p></div>
          )}
          {items.length > 0 && matches.length === 0 && (
            <div className="text-center py-12"><span className="text-5xl mb-4 block">🔍</span><p className="text-muted-foreground text-sm">{t('pantry_no_match')}</p></div>
          )}
          {readyRecipes.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-primary flex items-center gap-2 mb-3"><Check className="h-4 w-4" />{t('ready_to_cook')} ({readyRecipes.length})</h3>
              <div className="space-y-2">{readyRecipes.map(match => <MatchCard key={match.recipeId} match={match} tier="ready" />)}</div>
            </div>
          )}
          {almostRecipes.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-accent flex items-center gap-2 mb-3"><Zap className="h-4 w-4" />{t('almost_there')} ({almostRecipes.length})</h3>
              <div className="space-y-2">{almostRecipes.map(match => <MatchCard key={match.recipeId} match={match} tier="almost" />)}</div>
            </div>
          )}
          {storeRunRecipes.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground flex items-center gap-2 mb-2"><ShoppingCart className="h-4 w-4" />{t('store_run')} ({storeRunRecipes.length})</h3>
              <button onClick={() => setShowStoreRun(!showStoreRun)} className="text-xs text-accent hover:underline mb-2">{t('view_recipes', { count: String(storeRunRecipes.length) })}</button>
              {showStoreRun && <div className="space-y-2 opacity-70">{storeRunRecipes.map(match => <MatchCard key={match.recipeId} match={match} tier="store" />)}</div>}
            </div>
          )}
        </div>

        {matches.length > 0 && (
          <div className="p-4 border-t border-border">
            <Button onClick={handleViewAll} className="w-full bg-accent text-accent-foreground hover:bg-accent/90 rounded-full">
              {t('view_all_matches')}
            </Button>
          </div>
        )}
      </div>
    </>
  );
}

function MatchCard({ match, tier }: { match: RecipeMatch; tier: 'ready' | 'almost' | 'store' }) {
  const { t } = useI18n();
  const borderColor = tier === 'ready' ? 'border-l-primary' : tier === 'almost' ? 'border-l-accent' : 'border-l-muted-foreground';
  return (
    <div className={`bg-card rounded-lg border border-border ${borderColor} border-l-4 p-3 flex items-start gap-3`}>
      {match.dishPhotoUrl && <PrivatePhoto src={match.dishPhotoUrl} alt={match.title} className="w-14 h-14 rounded-lg object-cover flex-shrink-0" loading="lazy" />}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h4 className="text-sm font-semibold text-foreground line-clamp-1">{match.title}</h4>
          <span className={`text-xs font-bold rounded-full px-2 py-0.5 flex-shrink-0 ${tier === 'ready' ? 'bg-primary/10 text-primary' : tier === 'almost' ? 'bg-accent/10 text-accent' : 'bg-muted text-muted-foreground'}`}>{match.score}%</span>
        </div>
        {match.missingIngredients.length > 0 && (
          <p className="text-xs text-destructive mt-1">{t('missing')} {match.missingIngredients.join(', ')}</p>
        )}
      </div>
    </div>
  );
}
