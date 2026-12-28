import PrivatePhoto from '@/components/PrivatePhoto';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { scaleIngredientsList } from '@/lib/ingredientScaler';
import { detectTimerSeconds, formatTimer } from '@/lib/timerUtils';
import { Heart, Edit, Trash2, ChefHat, Globe, X, ArrowLeft, BookOpen, Eye, EyeOff, Timer, ChevronLeft, ChevronRight, List, AlignJustify, Pause, Play, Square, ThumbsUp, ThumbsDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import type { RecipeWithCategories, Category } from '@/lib/types';
import { getCatTagClass } from '@/lib/types';

const scaleOptions = [
  { label: '½×', value: 0.5 },
  { label: '1×', value: 1 },
  { label: '2×', value: 2 },
  { label: '3×', value: 3 },
];

interface StepTimer {
  remaining: number;
  total: number;
  running: boolean;
  paused: boolean;
  done: boolean;
}

function playTimerChime() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const playNote = (freq: number, startTime: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.3, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration);
    };
    const now = ctx.currentTime;
    playNote(659, now, 0.15);
    playNote(784, now + 0.15, 0.15);
    playNote(988, now + 0.3, 0.3);
  } catch { /* silently fail */ }
}

export default function RecipeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, lang } = useI18n();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [scale, setScale] = useState(1);
  const [cookingMode, setCookingMode] = useState(false);
  const [viewLang, setViewLang] = useState(lang);
  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(new Set());
  const [favorited, setFavorited] = useState(false);
  const [recipe, setRecipe] = useState<RecipeWithCategories | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [creatorName, setCreatorName] = useState('');
  const [showNotebook, setShowNotebook] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Voting
  const [userVote, setUserVote] = useState<1 | -1 | null>(null);
  const [likesCount, setLikesCount] = useState(0);
  const [dislikesCount, setDislikesCount] = useState(0);

  // Cooking mode
  const [stepByStep, setStepByStep] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [stepTimers, setStepTimers] = useState<Record<number, StepTimer>>({});
  const timerIntervalRef = useRef<number | null>(null);

  useEffect(() => { fetchRecipe(); }, [id]);

  useEffect(() => {
    const hasRunning = Object.values(stepTimers).some(t => t.running);
    if (hasRunning) {
      timerIntervalRef.current = window.setInterval(() => {
        setStepTimers(prev => {
          const next = { ...prev };
          let changed = false;
          for (const key of Object.keys(next)) {
            const idx = Number(key);
            const timer = next[idx];
            if (timer.running && timer.remaining > 0) {
              changed = true;
              if (timer.remaining <= 1) {
                next[idx] = { ...timer, remaining: 0, running: false, done: true };
                playTimerChime();
              } else {
                next[idx] = { ...timer, remaining: timer.remaining - 1 };
              }
            }
          }
          return changed ? next : prev;
        });
      }, 1000);
    }
    return () => { if (timerIntervalRef.current) clearInterval(timerIntervalRef.current); };
  }, [Object.values(stepTimers).some(t => t.running)]);

  const startTimer = (seconds: number, stepIdx: number) => {
    setStepTimers(prev => ({ ...prev, [stepIdx]: { remaining: seconds, total: seconds, running: true, paused: false, done: false } }));
  };
  const pauseTimer = (stepIdx: number) => {
    setStepTimers(prev => { const timer = prev[stepIdx]; if (!timer) return prev; return { ...prev, [stepIdx]: { ...timer, running: false, paused: true } }; });
  };
  const resumeTimer = (stepIdx: number) => {
    setStepTimers(prev => { const timer = prev[stepIdx]; if (!timer) return prev; return { ...prev, [stepIdx]: { ...timer, running: true, paused: false } }; });
  };
  const stopTimer = (stepIdx: number) => {
    setStepTimers(prev => { const next = { ...prev }; delete next[stepIdx]; return next; });
  };
  const stopAllTimers = () => setStepTimers({});

  const fetchRecipe = async () => {
    if (!id) return;
    setLoading(true);
    const [recipeRes, catsRes] = await Promise.all([
      supabase.from('recipes').select('*, recipe_categories(category_id)').eq('id', id).eq('deleted', false).single(),
      supabase.from('categories').select('*').eq('deleted', false),
    ]);

    if (recipeRes.data) {
      const r: any = recipeRes.data;
      const dishUrls = r.dish_photo_urls?.length ? r.dish_photo_urls : (r.dish_photo_url ? [r.dish_photo_url] : []);
      setRecipe({ ...r, categories: (r.recipe_categories || []).map((rc: any) => rc.category_id), dish_photo_urls: dishUrls });
      if (r.created_by) {
        const { data: authors } = await supabase.rpc('get_recipe_authors', { _recipe_id: id });
        const author = authors?.find(a => a.id === r.created_by);
        if (author) setCreatorName(author.name);
      }
    }
    if (catsRes.data) setCategories(catsRes.data as Category[]);

    // Fetch aggregate totals and only the current user's own vote
    const { data: voteTotals } = await supabase.rpc('get_recipe_vote_counts', { _recipe_id: id });
    const totals = voteTotals?.[0];
    setLikesCount(totals?.likes_count || 0);
    setDislikesCount(totals?.dislikes_count || 0);
    if (profile) {
      const { data: myVote } = await supabase.from('recipe_votes').select('vote').eq('recipe_id', id).eq('user_id', profile.id).maybeSingle();
      setUserVote(myVote ? (myVote.vote as 1 | -1) : null);
    }

    if (profile) {
      const { data: fav } = await supabase.from('favorites').select('recipe_id').eq('user_id', profile.id).eq('recipe_id', id).maybeSingle();
      setFavorited(!!fav);
    }
    setLoading(false);
  };

  const handleVote = async (value: 1 | -1) => {
    if (!profile || !id) return;
    if (userVote === value) {
      // Remove vote
      setUserVote(null);
      if (value === 1) setLikesCount(c => c - 1); else setDislikesCount(c => c - 1);
      await supabase.from('recipe_votes').delete().eq('recipe_id', id).eq('user_id', profile.id);
    } else {
      // Set or switch vote
      if (userVote === null) {
        if (value === 1) setLikesCount(c => c + 1); else setDislikesCount(c => c + 1);
        setUserVote(value);
        await supabase.from('recipe_votes').insert({ recipe_id: id, user_id: profile.id, vote: value });
      } else {
        // Switching
        if (value === 1) { setLikesCount(c => c + 1); setDislikesCount(c => c - 1); }
        else { setDislikesCount(c => c + 1); setLikesCount(c => c - 1); }
        setUserVote(value);
        await supabase.from('recipe_votes').update({ vote: value }).eq('recipe_id', id).eq('user_id', profile.id);
      }
    }
  };

  const toggleFavorite = async () => {
    if (!profile || !id) return;
    setFavorited(!favorited);
    if (favorited) {
      await supabase.from('favorites').delete().eq('user_id', profile.id).eq('recipe_id', id);
    } else {
      await supabase.from('favorites').insert({ user_id: profile.id, recipe_id: id });
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    const { error } = await supabase.from('recipes').update({ deleted: true }).eq('id', id);
    if (error) {
      toast({ title: 'Error', variant: 'destructive' });
    } else {
      toast({ title: t('recipe_deleted') });
      navigate('/', { replace: true });
    }
  };

  const canEdit = profile && recipe && (profile.role === 'ADMIN' || (profile.role === 'RECIPE_OWNER' && recipe.created_by === profile.id));

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-4">
        <Skeleton className="h-10 w-3/4" />
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!recipe) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">{t('no_recipes')}</p>
      </div>
    );
  }

  const title = viewLang === 'en' ? (recipe.title_en || recipe.title_es) : (recipe.title_es || recipe.title_en);
  const description = viewLang === 'en' ? (recipe.description_en || recipe.description_es) : (recipe.description_es || recipe.description_en);
  const rawIngredients = viewLang === 'en' ? (recipe.ingredients_en || recipe.ingredients_es || '') : (recipe.ingredients_es || recipe.ingredients_en || '');
  const rawSteps = viewLang === 'en' ? (recipe.steps_en || recipe.steps_es || '') : (recipe.steps_es || recipe.steps_en || '');
  const recipeNotes = viewLang === 'en' ? (recipe.notes_en || recipe.notes_es) : (recipe.notes_es || recipe.notes_en);

  const scaledIngredients = scaleIngredientsList(rawIngredients, scale);
  const ingredientLines = scaledIngredients.split('\n').filter(Boolean);
  const stepLines = rawSteps.split('\n').filter(Boolean);
  const year = recipe.created_at ? new Date(recipe.created_at).getFullYear() : '';
  const notebookPhotos = recipe.notebook_photo_urls || [];
  const dishPhotos = recipe.dish_photo_urls || [];

  const toggleIngredient = (idx: number) => {
    setCheckedIngredients(prev => { const next = new Set(prev); if (next.has(idx)) next.delete(idx); else next.add(idx); return next; });
  };

  const InlineTimer = ({ stepIdx }: { stepIdx: number }) => {
    const timer = stepTimers[stepIdx];
    if (!timer) return null;
    if (timer.done) {
      return (
        <div className="mt-2 flex items-center gap-2 rounded-lg bg-accent/20 border border-accent px-3 py-2">
          <Timer className="h-4 w-4 text-accent" />
          <span className="text-sm font-semibold text-accent">{t('timer_done', { step: String(stepIdx + 1) })}</span>
          <button onClick={() => stopTimer(stepIdx)} className="ml-auto text-xs font-medium text-foreground hover:underline">OK</button>
        </div>
      );
    }
    return (
      <div className="mt-2 flex items-center gap-2 rounded-lg bg-primary/10 border border-primary/20 px-3 py-2">
        <Timer className={`h-4 w-4 ${timer.paused ? 'text-muted-foreground' : 'text-primary'}`} />
        <span className={`font-mono text-lg font-bold ${timer.paused ? 'text-muted-foreground' : 'text-primary'}`}>{formatTimer(timer.remaining)}</span>
        {timer.paused && <span className="text-xs text-muted-foreground italic">{t('pause_timer')}</span>}
        <div className="ml-auto flex items-center gap-1.5">
          {timer.running ? (
            <button onClick={() => pauseTimer(stepIdx)} className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-muted hover:bg-muted/80 text-foreground transition-colors"><Pause className="h-3 w-3" /></button>
          ) : (
            <button onClick={() => resumeTimer(stepIdx)} className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-primary/20 hover:bg-primary/30 text-primary transition-colors"><Play className="h-3 w-3" /></button>
          )}
          <button onClick={() => stopTimer(stepIdx)} className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-destructive/10 hover:bg-destructive/20 text-destructive transition-colors"><Square className="h-3 w-3" /></button>
        </div>
      </div>
    );
  };

  const StartTimerButton = ({ stepIdx, stepText }: { stepIdx: number; stepText: string }) => {
    const seconds = detectTimerSeconds(stepText);
    const timer = stepTimers[stepIdx];
    if (!seconds || timer) return null;
    return (
      <button onClick={() => startTimer(seconds, stepIdx)} className="mt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent/10 text-accent text-xs font-medium hover:bg-accent/20 transition-colors">
        <Timer className="h-3 w-3" />{t('start_timer')} ({formatTimer(seconds)})
      </button>
    );
  };

  const ActiveTimerIcon = ({ stepIdx }: { stepIdx: number }) => {
    const timer = stepTimers[stepIdx];
    if (!timer) return null;
    return <Timer className={`h-4 w-4 flex-shrink-0 ${timer.done ? 'text-accent' : timer.paused ? 'text-muted-foreground' : 'text-primary animate-pulse'}`} />;
  };

  if (cookingMode) {
    return (
      <div className="fixed inset-0 z-50 bg-foreground/60 flex items-center justify-center p-4">
        <div className="bg-card rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-8 shadow-2xl relative">
          <button onClick={() => { setCookingMode(false); stopAllTimers(); }} className="absolute top-4 right-4 p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition-colors z-10" aria-label="Close">
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center justify-between mb-4 pr-8">
            <h2 className="font-heading text-2xl font-bold text-primary">{title}</h2>
            <span className="tag-pill bg-accent text-accent-foreground">{t('cooking_mode')}</span>
          </div>

          <div className="flex gap-2 mb-4">
            <button onClick={() => setStepByStep(false)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${!stepByStep ? 'bg-primary text-primary-foreground' : 'border border-border text-foreground hover:bg-muted'}`}><List className="h-3 w-3" />{t('all_steps')}</button>
            <button onClick={() => { setStepByStep(true); setCurrentStep(0); }} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${stepByStep ? 'bg-primary text-primary-foreground' : 'border border-border text-foreground hover:bg-muted'}`}><AlignJustify className="h-3 w-3" />{t('step_by_step')}</button>
          </div>

          <div className="flex gap-2 mb-6">
            {scaleOptions.map(opt => (
              <button key={opt.value} onClick={() => setScale(opt.value)} className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${scale === opt.value ? 'bg-primary text-primary-foreground' : 'border border-border text-foreground hover:bg-muted'}`}>{opt.label}</button>
            ))}
          </div>

          <h3 className="font-heading text-lg font-semibold text-primary mb-3">{t('ingredients')}</h3>
          <ul className="space-y-3 mb-8">
            {ingredientLines.map((line, idx) => (
              <li key={idx}>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" checked={checkedIngredients.has(idx)} onChange={() => toggleIngredient(idx)} className="h-5 w-5 rounded border-border text-primary accent-primary" />
                  <span className={`cooking-mode-text ${checkedIngredients.has(idx) ? 'line-through text-muted-foreground' : ''}`}>{line}</span>
                </label>
              </li>
            ))}
          </ul>

          <h3 className="font-heading text-lg font-semibold text-primary mb-3">{t('steps')}</h3>
          {stepByStep ? (
            <div className="mb-8">
              <div className="bg-primary/5 rounded-xl p-6 mb-3">
                <div className="flex items-start gap-3">
                  <span className="text-2xl font-bold text-primary flex-shrink-0">{currentStep + 1}.</span>
                  <ActiveTimerIcon stepIdx={currentStep} />
                  <span className="cooking-mode-text font-semibold text-foreground">{stepLines[currentStep]}</span>
                </div>
                <StartTimerButton stepIdx={currentStep} stepText={stepLines[currentStep]} />
                <InlineTimer stepIdx={currentStep} />
              </div>
              {currentStep < stepLines.length - 1 && (
                <div className="bg-muted/50 rounded-xl p-4 mb-4 opacity-70">
                  <div className="flex items-start gap-3">
                    <span className="text-lg font-bold text-muted-foreground flex-shrink-0">{currentStep + 2}.</span>
                    <ActiveTimerIcon stepIdx={currentStep + 1} />
                    <span className="text-sm text-muted-foreground">{stepLines[currentStep + 1]}</span>
                  </div>
                  <InlineTimer stepIdx={currentStep + 1} />
                </div>
              )}
              {currentStep === stepLines.length - 1 && (
                <p className="text-center text-primary font-heading font-semibold text-lg mb-4">🎉 {t('done')}</p>
              )}
              <div className="flex gap-3">
                <Button onClick={() => setCurrentStep(prev => Math.max(0, prev - 1))} disabled={currentStep === 0} variant="outline" className="flex-1 rounded-full py-6 text-base">
                  <ChevronLeft className="h-5 w-5 mr-1" />{t('prev_step')}
                </Button>
                <Button onClick={() => setCurrentStep(prev => Math.min(stepLines.length - 1, prev + 1))} disabled={currentStep === stepLines.length - 1} className="flex-1 rounded-full py-6 text-base bg-primary text-primary-foreground">
                  {t('next_step')}<ChevronRight className="h-5 w-5 ml-1" />
                </Button>
              </div>
            </div>
          ) : (
            <ol className="space-y-4 mb-8">
              {stepLines.map((step, idx) => (
                <li key={idx}>
                  <div className="flex gap-3 items-start">
                    <span className="cooking-mode-text font-bold text-primary flex-shrink-0">{idx + 1}.</span>
                    <ActiveTimerIcon stepIdx={idx} />
                    <span className="cooking-mode-text">{step}</span>
                  </div>
                  <div className="ml-8">
                    <StartTimerButton stepIdx={idx} stepText={step} />
                    <InlineTimer stepIdx={idx} />
                  </div>
                </li>
              ))}
            </ol>
          )}

          <Button onClick={() => { setCookingMode(false); stopAllTimers(); }} variant="outline" className="w-full rounded-full"><X className="h-4 w-4 mr-2" />{t('exit_cooking_mode')}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6"><ArrowLeft className="h-4 w-4" />{t('recipes')}</Link>
      <h1 className="font-heading text-3xl md:text-4xl font-bold text-primary mb-2">{title}</h1>
      {description && <p className="text-muted-foreground mb-4 recipe-body-text">{description}</p>}

      <div className="flex flex-wrap gap-2 mb-3">
        {recipe.categories.map(catId => {
          const cat = categories.find(c => c.id === catId);
          if (!cat) return null;
          return <span key={catId} className={`tag-pill ${getCatTagClass(categories, catId)}`}>{viewLang === 'en' ? cat.name_en : cat.name_es}</span>;
        })}
        {(recipe.tags || []).map(tag => <span key={tag} className="tag-pill bg-muted text-muted-foreground">{tag}</span>)}
      </div>

      <p className="text-xs text-muted-foreground mb-6">
        {creatorName
          ? t('added_by', { name: creatorName, year: String(year) })
          : t('added_in', { year: String(year) })
        }
      </p>

      <div className="flex flex-wrap gap-2 mb-4">
        <button onClick={toggleFavorite} className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium border transition-colors ${favorited ? 'bg-accent text-accent-foreground border-accent' : 'border-border text-foreground hover:bg-muted'}`}>
          <Heart className={`h-4 w-4 ${favorited ? 'fill-current' : ''}`} />{t('favorites')}
        </button>
        <button onClick={() => setViewLang(viewLang === 'en' ? 'es' : 'en')} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium border border-border text-foreground hover:bg-muted">
          <Globe className="h-4 w-4" />{viewLang === 'en' ? 'ES' : 'EN'}
        </button>
        <button onClick={() => setCookingMode(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90">
          <ChefHat className="h-4 w-4" />{t('cooking_mode')}
        </button>
        {canEdit && (
          <>
            <Link to={`/recipes/${id}/edit`} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium border border-border text-foreground hover:bg-muted">
              <Edit className="h-4 w-4" />{t('edit')}
            </Link>
            <button onClick={() => setShowDeleteModal(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium border border-destructive text-destructive hover:bg-destructive/10">
              <Trash2 className="h-4 w-4" />{t('delete')}
            </button>
          </>
        )}
      </div>

      {/* Voting widget */}
      {profile && (
        <div className="flex items-center gap-3 mb-8">
          <button
            onClick={() => handleVote(1)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${userVote === 1 ? 'bg-primary/10 border-primary text-primary' : 'border-border text-muted-foreground hover:bg-muted'}`}
          >
            <ThumbsUp className={`h-4 w-4 ${userVote === 1 ? 'fill-current' : ''}`} />
            {likesCount}
          </button>
          <button
            onClick={() => handleVote(-1)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${userVote === -1 ? 'bg-destructive/10 border-destructive text-destructive' : 'border-border text-muted-foreground hover:bg-muted'}`}
          >
            <ThumbsDown className={`h-4 w-4 ${userVote === -1 ? 'fill-current' : ''}`} />
            {dislikesCount}
          </button>
        </div>
      )}

      {/* Dish photos gallery */}
      {dishPhotos.length > 0 && (
        <div className="mb-8">
          <div className="rounded-2xl overflow-hidden mb-3">
            <PrivatePhoto src={dishPhotos[0]} alt={title || ''} className="w-full max-h-96 object-cover cursor-pointer" onClick={() => setLightboxUrl(dishPhotos[0])} />
          </div>
          {dishPhotos.length > 1 && (
            <div className="grid grid-cols-4 gap-2">
              {dishPhotos.slice(1).map((url, i) => (
                <button key={i} onClick={() => setLightboxUrl(url)} className="rounded-xl overflow-hidden border border-border hover:shadow-lg transition-shadow">
                  <PrivatePhoto src={url} alt={`${t('dish_photo')} ${i + 2}`} className="w-full h-24 object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {notebookPhotos.length > 0 && (
        <div className="mb-6">
          <button onClick={() => setShowNotebook(!showNotebook)} className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
            {showNotebook ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            <BookOpen className="h-4 w-4" />
            {showNotebook ? t('hide_notebook') : t('show_notebook')}
          </button>
          {showNotebook && (
            <div className="grid grid-cols-3 gap-3 mt-3">
              {notebookPhotos.map((url, i) => (
                <button key={i} onClick={() => setLightboxUrl(url)} className="rounded-xl overflow-hidden border border-border hover:shadow-lg transition-shadow">
                  <PrivatePhoto src={url} alt={`${t('from_notebook')} ${i + 1}`} className="w-full h-32 object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="bg-card rounded-2xl border border-border p-6 mb-6" style={{ boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading text-xl font-semibold text-primary">{t('ingredients')}</h2>
          <div className="flex gap-1">
            {scaleOptions.map(opt => (
              <button key={opt.value} onClick={() => setScale(opt.value)} className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${scale === opt.value ? 'bg-primary text-primary-foreground' : 'border border-border text-foreground hover:bg-muted'}`}>{opt.label}</button>
            ))}
          </div>
        </div>
        <ul className="space-y-2">
          {ingredientLines.map((line, idx) => <li key={idx} className="flex items-start gap-2 recipe-body-text"><span className="text-primary mt-1">•</span><span>{line}</span></li>)}
        </ul>
      </div>

      <div className="bg-card rounded-2xl border border-border p-6 mb-6" style={{ boxShadow: 'var(--shadow-card)' }}>
        <h2 className="font-heading text-xl font-semibold text-primary mb-4">{t('steps')}</h2>
        <ol className="space-y-4">
          {stepLines.map((step, idx) => <li key={idx} className="flex gap-3 recipe-body-text"><span className="font-bold text-primary flex-shrink-0">{idx + 1}.</span><span>{step}</span></li>)}
        </ol>
      </div>

      {recipeNotes && (
        <div className="bg-card rounded-2xl border border-border p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
          <h2 className="font-heading text-xl font-semibold text-muted-foreground mb-3">{t('notes')}</h2>
          <p className="italic text-muted-foreground recipe-body-text">{recipeNotes}</p>
        </div>
      )}

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 bg-foreground/60 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <p className="text-foreground font-medium mb-4">{t('confirm_delete')}</p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" onClick={() => setShowDeleteModal(false)}>{t('cancel')}</Button>
              <Button className="bg-destructive text-destructive-foreground" onClick={handleDelete}>{t('delete')}</Button>
            </div>
          </div>
        </div>
      )}

      {lightboxUrl && (
        <div className="fixed inset-0 z-50 bg-foreground/80 flex items-center justify-center p-4" onClick={() => setLightboxUrl(null)}>
          <div className="relative max-w-3xl w-full">
            <button onClick={() => setLightboxUrl(null)} className="absolute -top-10 right-0 text-primary-foreground"><X className="h-6 w-6" /></button>
            <PrivatePhoto src={lightboxUrl} alt="" className="w-full max-h-[85vh] object-contain rounded-xl" />
          </div>
        </div>
      )}
    </div>
  );
}
