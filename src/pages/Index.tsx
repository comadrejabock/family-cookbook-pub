import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Search, UtensilsCrossed, Plus, ArrowUpDown, SlidersHorizontal, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import RecipeCard from '@/components/RecipeCard';
import PantryDrawer from '@/components/PantryDrawer';
import { Skeleton } from '@/components/ui/skeleton';
import heroImage from '@/assets/hero-kitchen.jpg';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerClose } from '@/components/ui/drawer';
import { useIsMobile } from '@/hooks/use-mobile';
import type { RecipeWithCategories, Category, Subcategory } from '@/lib/types';
import { sortCategoriesByOrder } from '@/lib/types';

const PAGE_SIZE = 20;

export default function HomePage() {
  const { t, lang } = useI18n();
  const { profile } = useAuth();
  const isMobile = useIsMobile();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSubcategories, setSelectedSubcategories] = useState<string[]>([]);
  const [subcategorySearch, setSubcategorySearch] = useState('');
  const [pantryOpen, setPantryOpen] = useState(false);
  const [pantryFilter, setPantryFilter] = useState<string[] | null>(null);
  const [recipes, setRecipes] = useState<RecipeWithCategories[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [allSubcategories, setAllSubcategories] = useState<Subcategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [creatorNames, setCreatorNames] = useState<Record<string, string>>({});
  const [topRated, setTopRated] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Filter drawer state (mobile)
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  // Temp state for drawer (apply-on-submit)
  const [drawerCategories, setDrawerCategories] = useState<string[]>([]);
  const [drawerSubcategories, setDrawerSubcategories] = useState<string[]>([]);
  const [drawerSubSearch, setDrawerSubSearch] = useState('');

  // Recipe-subcategory mapping (loaded once)
  const [recipeSubcatMap, setRecipeSubcatMap] = useState<Record<string, string[]>>({});

  useEffect(() => {
    fetchData();
  }, []);

  // Infinite scroll observer
  useEffect(() => {
    if (observerRef.current) observerRef.current.disconnect();
    observerRef.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore && !loadingMore && !loading) {
        setPage(p => p + 1);
      }
    }, { threshold: 0.1 });
    if (sentinelRef.current) observerRef.current.observe(sentinelRef.current);
    return () => { observerRef.current?.disconnect(); };
  }, [hasMore, loadingMore, loading]);

  const fetchData = async () => {
    setLoading(true);
    const [recipesRes, catsRes, favsRes, votesRes, subsRes, rscRes] = await Promise.all([
      supabase.from('recipes')
        .select('id, title_en, title_es, description_en, description_es, dish_photo_url, dish_photo_urls, tags, created_by, created_at, is_published, deleted, recipe_categories(category_id)')
        .eq('is_published', true).eq('deleted', false),
      supabase.from('categories').select('*').eq('deleted', false),
      profile ? supabase.from('favorites').select('recipe_id').eq('user_id', profile.id) : Promise.resolve({ data: [] }),
      supabase.rpc('get_recipe_vote_counts'),
      supabase.from('subcategories').select('*').eq('deleted', false),
      supabase.from('recipe_subcategories').select('recipe_id, subcategory_id'),
    ]);

    const rscMap: Record<string, string[]> = {};
    if (rscRes.data) {
      (rscRes.data as any[]).forEach((r: any) => {
        if (!rscMap[r.recipe_id]) rscMap[r.recipe_id] = [];
        rscMap[r.recipe_id].push(r.subcategory_id);
      });
    }
    setRecipeSubcatMap(rscMap);

    const voteCounts: Record<string, { likes: number; dislikes: number }> = {};
    if (votesRes.data) {
      votesRes.data.forEach((v) => {
        voteCounts[v.recipe_id] = { likes: v.likes_count, dislikes: v.dislikes_count };
      });
    }

    if (recipesRes.data) {
      const mapped: RecipeWithCategories[] = recipesRes.data.map((r: any) => ({
        ...r,
        categories: (r.recipe_categories || []).map((rc: any) => rc.category_id),
        subcategories: rscMap[r.id] || [],
        dish_photo_urls: r.dish_photo_urls?.length ? r.dish_photo_urls : (r.dish_photo_url ? [r.dish_photo_url] : []),
        likes_count: voteCounts[r.id]?.likes || 0,
        dislikes_count: voteCounts[r.id]?.dislikes || 0,
      }));
      setRecipes(mapped);

      const creatorIds = [...new Set(mapped.map(r => r.created_by).filter(Boolean))] as string[];
      if (creatorIds.length > 0) {
        const { data: profiles } = await supabase.rpc('get_recipe_authors');
        if (profiles) {
          const names: Record<string, string> = {};
          profiles.forEach((p: any) => { names[p.id] = p.name; });
          setCreatorNames(names);
        }
      }
    }
    if (catsRes.data) setCategories(sortCategoriesByOrder(catsRes.data as Category[]));
    if (subsRes.data) setAllSubcategories(subsRes.data as Subcategory[]);
    if (favsRes.data) setFavoriteIds(new Set((favsRes.data as any[]).map(f => f.recipe_id)));
    setLoading(false);
  };

  const toggleCategory = (catId: string) => {
    setSelectedCategories(prev => {
      const next = prev.includes(catId) ? prev.filter(c => c !== catId) : [...prev, catId];
      // Keep only subcategories whose parent is still selected
      setSelectedSubcategories(currentSubs =>
        currentSubs.filter(subId => {
          const sub = allSubcategories.find(s => s.id === subId);
          return sub && next.includes(sub.category_id);
        })
      );
      return next;
    });
    setSubcategorySearch('');
    setPage(1);
  };

  const toggleSubcategory = (subId: string) => {
    setSelectedSubcategories(prev =>
      prev.includes(subId) ? prev.filter(s => s !== subId) : [...prev, subId]
    );
    setPage(1);
  };

  const handlePantryViewAll = (matchedRecipeIds: string[]) => {
    setPantryFilter(matchedRecipeIds);
    setPantryOpen(false);
  };

  const visibleSubcategories = useMemo(() => {
    if (selectedCategories.length === 0) return [];
    return allSubcategories
      .filter(s => selectedCategories.includes(s.category_id) && !s.deleted)
      .sort((a, b) => a.position - b.position);
  }, [selectedCategories, allSubcategories]);

  const subcategorySuggestions = useMemo(() => {
    if (selectedCategories.length > 0 || !subcategorySearch.trim()) return [];
    const q = subcategorySearch.toLowerCase();
    return allSubcategories.filter(s => {
      const name = lang === 'en' ? s.name_en : s.name_es;
      return name.toLowerCase().includes(q) && !s.deleted;
    }).slice(0, 10);
  }, [subcategorySearch, allSubcategories, selectedCategories, lang]);

  // Drawer subcategory suggestions
  const drawerSubSuggestions = useMemo(() => {
    if (drawerCategories.length > 0 || !drawerSubSearch.trim()) return [];
    const q = drawerSubSearch.toLowerCase();
    return allSubcategories.filter(s => {
      const name = lang === 'en' ? s.name_en : s.name_es;
      return name.toLowerCase().includes(q) && !s.deleted;
    }).slice(0, 10);
  }, [drawerSubSearch, allSubcategories, drawerCategories, lang]);

  // Drawer visible subcategories
  const drawerVisibleSubs = useMemo(() => {
    if (drawerCategories.length === 0) return [];
    return allSubcategories
      .filter(s => drawerCategories.includes(s.category_id) && !s.deleted)
      .sort((a, b) => a.position - b.position);
  }, [drawerCategories, allSubcategories]);

  const hasActiveFilters = selectedCategories.length > 0 || selectedSubcategories.length > 0;

  const clearAllFilters = () => {
    setSelectedCategories([]);
    setSelectedSubcategories([]);
    setSubcategorySearch('');
    setTopRated(false);
    setPage(1);
  };

  const clearDrawerFilters = () => {
    setDrawerCategories([]);
    setDrawerSubcategories([]);
    setDrawerSubSearch('');
  };

  const openFilterDrawer = () => {
    setDrawerCategories([...selectedCategories]);
    setDrawerSubcategories([...selectedSubcategories]);
    setDrawerSubSearch('');
    setFilterDrawerOpen(true);
  };

  const applyDrawerFilters = () => {
    setSelectedCategories(drawerCategories);
    setSelectedSubcategories(drawerSubcategories);
    setSubcategorySearch('');
    setPage(1);
    setFilterDrawerOpen(false);
  };

  const filteredRecipes = useMemo(() => {
    let result = recipes.filter(recipe => {
      if (pantryFilter && !pantryFilter.includes(recipe.id)) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const title = (lang === 'en' ? recipe.title_en : recipe.title_es) || '';
        const desc = (lang === 'en' ? recipe.description_en : recipe.description_es) || '';
        const allText = `${title} ${desc} ${(recipe.tags || []).join(' ')}`.toLowerCase();
        if (!allText.includes(q)) return false;
      }
      if (selectedCategories.length > 0) {
        if (!recipe.categories.some((c: string) => selectedCategories.includes(c))) return false;
      }
      if (selectedSubcategories.length > 0) {
        const recipeSubs = recipeSubcatMap[recipe.id] || [];
        if (!recipeSubs.some(s => selectedSubcategories.includes(s))) return false;
      }
      return true;
    });

    if (topRated) {
      result = [...result].sort((a, b) => (b.likes_count || 0) - (a.likes_count || 0));
    }

    return result;
  }, [searchQuery, selectedCategories, selectedSubcategories, lang, recipes, pantryFilter, topRated, recipeSubcatMap]);

  const paginatedRecipes = useMemo(() => {
    const slice = filteredRecipes.slice(0, page * PAGE_SIZE);
    setHasMore(slice.length < filteredRecipes.length);
    return slice;
  }, [filteredRecipes, page]);

  const toggleFavorite = async (recipeId: string) => {
    if (!profile) return;
    const isFav = favoriteIds.has(recipeId);
    setFavoriteIds(prev => {
      const next = new Set(prev);
      if (isFav) next.delete(recipeId); else next.add(recipeId);
      return next;
    });
    if (isFav) {
      await supabase.from('favorites').delete().eq('user_id', profile.id).eq('recipe_id', recipeId);
    } else {
      await supabase.from('favorites').insert({ user_id: profile.id, recipe_id: recipeId });
    }
  };

  const getCatChipStyle = (catId: string) => {
    const cat = categories.find(c => c.id === catId);
    if (!cat?.color_hex) return {};
    return {
      backgroundColor: cat.color_hex + '22',
      color: cat.color_hex,
      borderColor: cat.color_hex + '44',
      border: '1px solid',
    };
  };

  // Unique creators for drawer "Author" filter — build from loaded recipes
  const uniqueCreators = useMemo(() => {
    const ids = [...new Set(recipes.map(r => r.created_by).filter(Boolean))] as string[];
    return ids.map(id => ({ id, name: creatorNames[id] || id })).filter(c => c.name !== c.id);
  }, [recipes, creatorNames]);

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="relative h-72 md:h-80 flex items-center justify-center overflow-hidden">
        <img src={heroImage} alt="Kitchen table" className="absolute inset-0 w-full h-full object-cover" width={1600} height={800} loading="eager" />
        <div className="absolute inset-0 bg-foreground/35" />
        <button
          onClick={() => setPantryOpen(true)}
          className="absolute top-4 right-4 z-20 pantry-pill whitespace-nowrap shadow-md hover:opacity-90 transition-opacity cursor-pointer py-2.5 px-4"
        >
          <UtensilsCrossed className="h-4 w-4" />
          {t('pantry_title')}
        </button>
        <div className="relative z-10 text-center px-4 w-full max-w-2xl mx-auto">
          <h1 className="font-heading text-3xl md:text-4xl font-bold text-primary-foreground mb-2">{t('app_name')}</h1>
          <p className="text-primary-foreground/80 text-sm mb-6">{t('app_subtitle')}</p>
          {/* Search in hero on desktop only */}
          <div className="max-w-lg mx-auto hidden lg:block">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => { setSearchQuery(e.target.value); setPantryFilter(null); setPage(1); }}
                placeholder={t('search_placeholder')}
                className="w-full pl-11 pr-4 py-3 bg-card rounded-full text-sm shadow-lg focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Pantry filter active indicator */}
      {pantryFilter && (
        <div className="max-w-7xl mx-auto px-4 pt-4">
          <div className="flex items-center gap-2 bg-accent/10 rounded-lg px-4 py-2">
            <span className="text-sm text-accent font-medium">
              {lang === 'es' ? `Mostrando ${filteredRecipes.length} recetas de tu despensa` : `Showing ${filteredRecipes.length} pantry matches`}
            </span>
            <button onClick={() => setPantryFilter(null)} className="text-xs text-accent hover:underline ml-auto">
              {t('clear_filters')}
            </button>
          </div>
        </div>
      )}

      {/* ===== MOBILE / TABLET: Compact top bar + filter drawer ===== */}
      <section className="lg:hidden max-w-7xl mx-auto px-4 py-3">
        {/* Search bar */}
        <div className="relative mb-3">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => { setSearchQuery(e.target.value); setPantryFilter(null); setPage(1); }}
            placeholder={t('search_placeholder')}
            className="w-full pl-11 pr-4 py-2.5 bg-card border border-border rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
        {/* Filter controls row */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={openFilterDrawer}
            className="rounded-full text-xs gap-1.5 h-8"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {t('filters')}
            {hasActiveFilters && (
              <span className="bg-primary text-primary-foreground rounded-full w-4 h-4 text-[10px] flex items-center justify-center">
                {selectedCategories.length + selectedSubcategories.length}
              </span>
            )}
          </Button>
          <button
            onClick={() => { setTopRated(prev => !prev); setPage(1); }}
            className={`tag-pill text-xs transition-opacity flex items-center gap-1 ${
              topRated
                ? 'bg-accent text-accent-foreground'
                : 'bg-muted text-muted-foreground hover:opacity-80'
            }`}
          >
            <ArrowUpDown className="h-3 w-3" />
            {t('top_rated')}
          </button>
          {(hasActiveFilters || topRated) && (
            <button
              onClick={clearAllFilters}
              className="text-xs text-destructive hover:underline whitespace-nowrap"
            >
              {t('clear_filters')}
            </button>
          )}
        </div>

        {/* Active filter pills (mobile) */}
        {hasActiveFilters && (
          <div className="flex gap-1.5 flex-wrap mt-2">
            {selectedCategories.map(catId => {
              const cat = categories.find(c => c.id === catId);
              if (!cat) return null;
              return (
                <span key={catId} className="tag-pill bg-primary/10 text-primary text-xs flex items-center gap-1">
                  {lang === 'en' ? cat.name_en : cat.name_es}
                  <button onClick={() => toggleCategory(catId)}><X className="h-3 w-3" /></button>
                </span>
              );
            })}
            {selectedSubcategories.map(subId => {
              const sub = allSubcategories.find(s => s.id === subId);
              if (!sub) return null;
              const parentCat = categories.find(c => c.id === sub.category_id);
              return (
                <span key={subId} className="tag-pill bg-accent/10 text-accent text-xs flex items-center gap-1">
                  {parentCat && <span className="opacity-60">{lang === 'en' ? parentCat.name_en : parentCat.name_es} ›</span>}
                  {lang === 'en' ? sub.name_en : sub.name_es}
                  <button onClick={() => toggleSubcategory(subId)}><X className="h-3 w-3" /></button>
                </span>
              );
            })}
          </div>
        )}
      </section>

      {/* Mobile Filter Drawer */}
      <Drawer open={filterDrawerOpen} onOpenChange={setFilterDrawerOpen}>
        <DrawerContent className="max-h-[85vh]">
          <DrawerHeader className="flex items-center justify-between pb-2">
            <DrawerTitle className="font-heading text-lg">{t('filters')}</DrawerTitle>
            <div className="flex items-center gap-3">
              {(drawerCategories.length > 0 || drawerSubcategories.length > 0) && (
                <button onClick={clearDrawerFilters} className="text-xs text-destructive hover:underline">
                  {t('clear_all')}
                </button>
              )}
              <DrawerClose asChild>
                <button className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
              </DrawerClose>
            </div>
          </DrawerHeader>

          <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-6">
            {/* Category section */}
            <div>
              <h3 className="text-sm font-semibold text-foreground mb-2">{t('category')}</h3>
              <div className="flex flex-col gap-1.5">
                {categories.map(cat => {
                  const name = lang === 'en' ? cat.name_en : cat.name_es;
                  const isSelected = drawerCategories.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      onClick={() => {
                        setDrawerCategories(prev => {
                          const next = prev.includes(cat.id)
                            ? prev.filter(c => c !== cat.id)
                            : [...prev, cat.id];
                          // Only drop subcategories whose parent is no longer selected
                          setDrawerSubcategories(currentSubs =>
                            currentSubs.filter(subId => {
                              const sub = allSubcategories.find(s => s.id === subId);
                              return sub && next.includes(sub.category_id);
                            })
                          );
                          return next;
                        });
                        setDrawerSubSearch('');
                      }}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-left transition-colors ${
                        isSelected ? 'bg-primary/10 text-primary font-medium' : 'text-foreground hover:bg-muted'
                      }`}
                    >
                      {cat.color_hex && (
                        <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color_hex }} />
                      )}
                      {name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Subcategory section */}
            <div>
              <h3 className="text-sm font-semibold text-foreground mb-2">{t('subcategory')}</h3>
              {drawerCategories.length > 0 ? (
                <div className="flex flex-col gap-1">
                  {drawerCategories.map(catId => {
                    const cat = categories.find(c => c.id === catId);
                    const subs = allSubcategories
                      .filter(s => s.category_id === catId && !s.deleted)
                      .sort((a, b) => a.position - b.position);
                    if (subs.length === 0) return null;
                    return (
                      <div key={catId} className="mb-2">
                        <p className="text-xs text-muted-foreground font-medium mb-1 px-1">
                          {cat ? (lang === 'en' ? cat.name_en : cat.name_es) : ''}
                        </p>
                        {subs.map(sub => {
                          const isSelected = drawerSubcategories.includes(sub.id);
                          return (
                            <button
                              key={sub.id}
                              onClick={() => setDrawerSubcategories(prev =>
                                prev.includes(sub.id) ? prev.filter(s => s !== sub.id) : [...prev, sub.id]
                              )}
                              className={`w-full text-left px-3 py-1.5 rounded-md text-sm transition-colors ${
                                isSelected ? 'bg-accent/10 text-accent font-medium' : 'text-foreground hover:bg-muted'
                              }`}
                            >
                              {lang === 'en' ? sub.name_en : sub.name_es}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div>
                  <div className="relative mb-2">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <input
                      type="text"
                      value={drawerSubSearch}
                      onChange={e => setDrawerSubSearch(e.target.value)}
                      placeholder={t('search_subcategory')}
                      className="w-full pl-9 pr-4 py-2 bg-background border border-border rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>
                  {drawerSubSuggestions.length > 0 && (
                    <div className="flex flex-col gap-0.5">
                      {drawerSubSuggestions.map(sub => {
                        const parentCat = categories.find(c => c.id === sub.category_id);
                        const isSelected = drawerSubcategories.includes(sub.id);
                        return (
                          <button
                            key={sub.id}
                            onClick={() => setDrawerSubcategories(prev =>
                              prev.includes(sub.id) ? prev.filter(s => s !== sub.id) : [...prev, sub.id]
                            )}
                            className={`w-full text-left px-3 py-2 rounded-md text-xs transition-colors flex items-center gap-2 ${
                              isSelected ? 'bg-accent/10 text-accent font-medium' : 'hover:bg-muted'
                            }`}
                          >
                            <span className="text-muted-foreground">
                              {parentCat ? (lang === 'en' ? parentCat.name_en : parentCat.name_es) : ''} ›
                            </span>
                            <span>{lang === 'en' ? sub.name_en : sub.name_es}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Tags section */}
            {(() => {
              const allTags = [...new Set(recipes.flatMap(r => r.tags || []))].filter(Boolean).sort();
              if (allTags.length === 0) return null;
              return (
                <div>
                  <h3 className="text-sm font-semibold text-foreground mb-2">{t('tags')}</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {allTags.map(tag => (
                      <button
                        key={tag}
                        onClick={() => { setSearchQuery(tag); }}
                        className="tag-pill text-xs bg-muted text-muted-foreground hover:opacity-80"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Apply button */}
          <div className="px-4 py-3 border-t border-border">
            <Button onClick={applyDrawerFilters} className="w-full bg-primary text-primary-foreground rounded-xl">
              {t('apply_filters')}
            </Button>
          </div>
        </DrawerContent>
      </Drawer>

      {/* ===== DESKTOP: Multi-line category chips + subcategory row ===== */}
      <section className="hidden lg:block max-w-7xl mx-auto px-4 py-4">
        <div className="flex flex-wrap gap-2 max-h-32 overflow-hidden relative">
          <button
            onClick={() => { setSelectedCategories([]); setSelectedSubcategories([]); setSubcategorySearch(''); setTopRated(false); setPage(1); }}
            className={`tag-pill flex-shrink-0 transition-opacity ${
              selectedCategories.length === 0 && !topRated
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted text-muted-foreground hover:opacity-80'
            }`}
          >
            {t('all')}
          </button>
          <button
            onClick={() => { setTopRated(prev => !prev); setPage(1); }}
            className={`tag-pill flex-shrink-0 transition-opacity flex items-center gap-1 ${
              topRated
                ? 'bg-accent text-accent-foreground'
                : 'bg-muted text-muted-foreground hover:opacity-80'
            }`}
          >
            <ArrowUpDown className="h-3 w-3" />
            {t('top_rated')}
          </button>
          {categories.map(cat => {
            const catName = lang === 'en' ? cat.name_en : cat.name_es;
            const isSelected = selectedCategories.includes(cat.id);
            const hasColor = !!cat.color_hex;
            const chipStyle = hasColor ? getCatChipStyle(cat.id) : undefined;
            return (
              <button
                key={cat.id}
                onClick={() => toggleCategory(cat.id)}
                style={chipStyle}
                className={`tag-pill flex-shrink-0 transition-opacity ${
                  hasColor ? '' : 'tag-pantry'
                } ${isSelected ? 'opacity-100 font-semibold' : 'opacity-60 hover:opacity-80'}`}
              >
                {catName}
              </button>
            );
          })}
        </div>

        {/* Subcategory chips (when categories selected) */}
        {visibleSubcategories.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-2 pb-1">
            {visibleSubcategories.map(sub => {
              const name = lang === 'en' ? sub.name_en : sub.name_es;
              const isSelected = selectedSubcategories.includes(sub.id);
              return (
                <button
                  key={sub.id}
                  onClick={() => toggleSubcategory(sub.id)}
                  className={`tag-pill flex-shrink-0 text-xs transition-opacity ${
                    isSelected ? 'bg-accent text-accent-foreground font-semibold' : 'bg-muted/70 text-muted-foreground opacity-70 hover:opacity-90'
                  }`}
                >
                  {name}
                </button>
              );
            })}
          </div>
        )}

        {/* Subcategory search (when no categories selected) */}
        {selectedCategories.length === 0 && (
          <div className="relative mt-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={subcategorySearch}
              onChange={e => setSubcategorySearch(e.target.value)}
              placeholder={t('search_subcategory')}
              className="w-full max-w-sm pl-9 pr-4 py-2 bg-card border border-border rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            {subcategorySuggestions.length > 0 && (
              <div className="absolute z-30 top-full mt-1 w-full max-w-sm bg-card border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                {subcategorySuggestions.map(sub => {
                  const parentCat = categories.find(c => c.id === sub.category_id);
                  const parentName = parentCat ? (lang === 'en' ? parentCat.name_en : parentCat.name_es) : '';
                  const subName = lang === 'en' ? sub.name_en : sub.name_es;
                  return (
                    <button
                      key={sub.id}
                      onClick={() => {
                        toggleSubcategory(sub.id);
                        setSubcategorySearch('');
                      }}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-muted flex items-center gap-2"
                    >
                      <span className="text-muted-foreground">{parentName} ›</span>
                      <span className="font-medium">{subName}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Active subcategory filter pills (desktop, no category selected) */}
        {selectedSubcategories.length > 0 && selectedCategories.length === 0 && (
          <div className="flex gap-1.5 flex-wrap mt-2">
            {selectedSubcategories.map(subId => {
              const sub = allSubcategories.find(s => s.id === subId);
              if (!sub) return null;
              const parentCat = categories.find(c => c.id === sub.category_id);
              return (
                <span key={subId} className="tag-pill bg-accent text-accent-foreground text-xs flex items-center gap-1">
                  {parentCat && <span className="opacity-60">{lang === 'en' ? parentCat.name_en : parentCat.name_es} ›</span>}
                  {lang === 'en' ? sub.name_en : sub.name_es}
                  <button onClick={() => toggleSubcategory(subId)}><span className="ml-0.5">×</span></button>
                </span>
              );
            })}
          </div>
        )}
      </section>

      {/* Recipe Grid */}
      <section className="max-w-7xl mx-auto px-4 pb-12">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-card rounded-2xl border border-border overflow-hidden">
                <Skeleton className="aspect-[4/3] w-full" />
                <div className="p-4 space-y-2">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : paginatedRecipes.length > 0 ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {paginatedRecipes.map(recipe => (
                <RecipeCard
                  key={recipe.id}
                  recipe={recipe}
                  categories={categories}
                  isFavorited={favoriteIds.has(recipe.id)}
                  onToggleFavorite={() => toggleFavorite(recipe.id)}
                  createdByName={recipe.created_by ? creatorNames[recipe.created_by] : undefined}
                />
              ))}
            </div>
            {hasMore && (
              <div ref={sentinelRef} className="flex justify-center py-8">
                <Skeleton className="h-8 w-32 rounded-full" />
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-16">
            <span className="text-5xl mb-4 block">🍳</span>
            <p className="text-muted-foreground mb-4">
              {recipes.length === 0 ? t('empty_recipes') : t('no_recipes')}
            </p>
            {recipes.length === 0 ? (
              <Link to="/recipes/new">
                <Button className="bg-primary text-primary-foreground rounded-xl">
                  <Plus className="h-4 w-4 mr-2" />
                  {t('add_recipe')}
                </Button>
              </Link>
            ) : (
              <button
                onClick={clearAllFilters}
                className="text-sm text-accent hover:underline"
              >
                {t('clear_filters')}
              </button>
            )}
          </div>
        )}
      </section>

      <PantryDrawer
        isOpen={pantryOpen}
        onClose={() => setPantryOpen(false)}
        recipes={recipes}
        onViewAll={handlePantryViewAll}
      />
    </div>
  );
}
