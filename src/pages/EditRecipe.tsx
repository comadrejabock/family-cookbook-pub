import PrivatePhoto from '@/components/PrivatePhoto';
import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { X, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import type { Category, Subcategory } from '@/lib/types';
import { sortCategoriesByOrder } from '@/lib/types';

export default function EditRecipePage() {
  const { id } = useParams<{ id: string }>();
  const { t, lang } = useI18n();
  const { profile } = useAuth();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [steps, setSteps] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSubcategories, setSelectedSubcategories] = useState<string[]>([]);
  const [tagsInput, setTagsInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [allSubcategories, setAllSubcategories] = useState<Subcategory[]>([]);
  const [mainLang, setMainLang] = useState('es');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [recipeOwner, setRecipeOwner] = useState<string | null>(null);
  const canEdit = !!profile?.active && (profile.role === 'ADMIN' || (profile.role === 'RECIPE_OWNER' && recipeOwner === profile.id));

  // Multiple dish photos: existing URLs + new files
  const [existingDishUrls, setExistingDishUrls] = useState<string[]>([]);
  const [newDishPhotos, setNewDishPhotos] = useState<File[]>([]);
  const [newDishPreviews, setNewDishPreviews] = useState<string[]>([]);

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    if (!id) return;
    const [recipeRes, catsRes, rcRes, subsRes, rscRes] = await Promise.all([
      supabase.from('recipes').select('*').eq('id', id).single(),
      supabase.from('categories').select('*').eq('deleted', false),
      supabase.from('recipe_categories').select('category_id').eq('recipe_id', id),
      supabase.from('subcategories').select('*').eq('deleted', false),
      supabase.from('recipe_subcategories').select('subcategory_id').eq('recipe_id', id),
    ]);
    if (recipeRes.data) {
      const r = recipeRes.data;
      setRecipeOwner(r.created_by);
      const ml = r.main_language || 'es';
      setMainLang(ml);
      setTitle((ml === 'es' ? r.title_es : r.title_en) || r.title_es || r.title_en || '');
      setDescription((ml === 'es' ? r.description_es : r.description_en) || '');
      setIngredients((ml === 'es' ? r.ingredients_es : r.ingredients_en) || '');
      setSteps((ml === 'es' ? r.steps_es : r.steps_en) || '');
      setNotes((ml === 'es' ? r.notes_es : r.notes_en) || '');
      setTags(r.tags || []);
      const urls = (r as any).dish_photo_urls?.length ? (r as any).dish_photo_urls : (r.dish_photo_url ? [r.dish_photo_url] : []);
      setExistingDishUrls(urls);
    }
    if (catsRes.data) setCategories(sortCategoriesByOrder(catsRes.data as Category[]));
    if (rcRes.data) setSelectedCategories(rcRes.data.map((rc: any) => rc.category_id));
    if (subsRes.data) setAllSubcategories(subsRes.data as Subcategory[]);
    if (rscRes.data) setSelectedSubcategories(rscRes.data.map((rsc: any) => rsc.subcategory_id));
    setLoading(false);
  };

  const groupedSubcategories = useMemo(() => {
    const groups: { category: Category; subs: Subcategory[] }[] = [];
    for (const catId of selectedCategories) {
      const cat = categories.find(c => c.id === catId);
      if (!cat) continue;
      const subs = allSubcategories.filter(s => s.category_id === catId && !s.deleted).sort((a, b) => a.position - b.position);
      if (subs.length > 0) groups.push({ category: cat, subs });
    }
    return groups;
  }, [selectedCategories, categories, allSubcategories]);

  // Remove subcategories whose parent category was deselected
  useEffect(() => {
    if (!loading) {
      const validSubIds = new Set(allSubcategories.filter(s => selectedCategories.includes(s.category_id)).map(s => s.id));
      setSelectedSubcategories(prev => prev.filter(id => validSubIds.has(id)));
    }
  }, [selectedCategories, allSubcategories, loading]);

  const canSave = title.trim() && ingredients.trim() && steps.trim();

  const handleNewDishPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const valid = files.filter(f => {
      if (f.size > 10 * 1024 * 1024) {
        toast({ title: t('image_too_large'), variant: 'destructive' });
        return false;
      }
      return true;
    });
    setNewDishPhotos(prev => [...prev, ...valid]);
    setNewDishPreviews(prev => [...prev, ...valid.map(f => URL.createObjectURL(f))]);
  };

  const removeExistingDish = (idx: number) => {
    setExistingDishUrls(prev => prev.filter((_, i) => i !== idx));
  };

  const removeNewDish = (idx: number) => {
    setNewDishPhotos(prev => prev.filter((_, i) => i !== idx));
    setNewDishPreviews(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (!canSave || !profile || !id || !canEdit) return;
    setSaving(true);

    const uploadedUrls: string[] = [];
    for (const file of newDishPhotos) {
      const path = `${Date.now()}-${file.name}`;
      const { error: upErr } = await supabase.storage.from('dish-photos').upload(path, file);
      if (!upErr) {
        const { data: urlData } = supabase.storage.from('dish-photos').getPublicUrl(path);
        uploadedUrls.push(urlData.publicUrl);
      }
    }

    const allDishUrls = [...existingDishUrls, ...uploadedUrls];

    const isEs = mainLang === 'es';
    const updates: any = {
      dish_photo_url: allDishUrls[0] || null,
      dish_photo_urls: allDishUrls,
      tags,
      updated_by: profile.id,
    };

    if (isEs) {
      updates.title_es = title;
      updates.description_es = description;
      updates.ingredients_es = ingredients;
      updates.steps_es = steps;
      updates.notes_es = notes;
    } else {
      updates.title_en = title;
      updates.description_en = description;
      updates.ingredients_en = ingredients;
      updates.steps_en = steps;
      updates.notes_en = notes;
    }

    // Auto-translate
    try {
      const fields = { title, description, ingredients, steps, notes };
      const res = await supabase.functions.invoke('translate-recipe', {
        body: { fields, fromLang: mainLang, toLang: isEs ? 'en' : 'es' },
      });
      const translated = res.data;
      if (translated && !translated.error) {
        if (isEs) {
          updates.title_en = translated.title || null;
          updates.description_en = translated.description || null;
          updates.ingredients_en = translated.ingredients || null;
          updates.steps_en = translated.steps || null;
          updates.notes_en = translated.notes || null;
        } else {
          updates.title_es = translated.title || null;
          updates.description_es = translated.description || null;
          updates.ingredients_es = translated.ingredients || null;
          updates.steps_es = translated.steps || null;
          updates.notes_es = translated.notes || null;
        }
      }
    } catch (e) {
      console.warn('Translation failed:', e);
    }

    const { error } = await supabase.from('recipes').update(updates).eq('id', id);
    if (error) {
      toast({ title: t('error_saving'), variant: 'destructive' });
      setSaving(false);
      return;
    }

    // Update categories
    await supabase.from('recipe_categories').delete().eq('recipe_id', id);
    if (selectedCategories.length > 0) {
      await supabase.from('recipe_categories').insert(
        selectedCategories.map(catId => ({ recipe_id: id, category_id: catId }))
      );
    }

    // Update subcategories
    await supabase.from('recipe_subcategories').delete().eq('recipe_id', id);
    if (selectedSubcategories.length > 0) {
      await supabase.from('recipe_subcategories').insert(
        selectedSubcategories.map(subId => ({ recipe_id: id, subcategory_id: subId }))
      );
    }

    toast({ title: t('recipe_updated') });
    navigate(`/recipes/${id}`);
  };

  const toggleCategory = (catId: string) => {
    setSelectedCategories(prev => prev.includes(catId) ? prev.filter(c => c !== catId) : [...prev, catId]);
  };

  const toggleSubcategory = (subId: string) => {
    setSelectedSubcategories(prev => prev.includes(subId) ? prev.filter(s => s !== subId) : [...prev, subId]);
  };

  const addTag = (val: string) => {
    const trimmed = val.trim();
    if (trimmed && !tags.includes(trimmed)) setTags(prev => [...prev, trimmed]);
    setTagsInput('');
  };

  if (loading) return <div className="max-w-2xl mx-auto px-4 py-8"><Skeleton className="h-10 w-1/2 mb-6" /><Skeleton className="h-64 w-full" /></div>;

  if (!loading && !canEdit) return null;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="font-heading text-3xl font-bold text-primary mb-6">{t('edit_recipe')}</h1>

      <div className="space-y-6">
        <div className="bg-card rounded-2xl border border-border p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
          <h2 className="font-heading text-lg font-semibold text-primary mb-4">{t('recipe_info')}</h2>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">{t('title')} *</label>
              <input type="text" value={title} onChange={e => setTitle(e.target.value)} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm font-heading focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">{t('description')}</label>
              <textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">{t('categories')}</label>
              <div className="flex flex-wrap gap-2">
                {categories.map(cat => {
                  const selected = selectedCategories.includes(cat.id);
                  return (
                    <button key={cat.id} type="button" onClick={() => toggleCategory(cat.id)} className={`tag-pill transition-opacity ${selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground opacity-60 hover:opacity-80'}`}>
                      {lang === 'en' ? cat.name_en : cat.name_es}
                    </button>
                  );
                })}
              </div>
            </div>
            {/* Subcategories */}
            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">{t('subcategories')}</label>
              {groupedSubcategories.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">{t('subcategory_hint')}</p>
              ) : (
                <div className="space-y-2">
                  {groupedSubcategories.map(({ category, subs }) => (
                    <div key={category.id}>
                      <p className="text-xs font-medium text-muted-foreground mb-1">{lang === 'en' ? category.name_en : category.name_es}</p>
                      <div className="flex flex-wrap gap-2">
                        {subs.map(sub => {
                          const selected = selectedSubcategories.includes(sub.id);
                          return (
                            <button key={sub.id} type="button" onClick={() => toggleSubcategory(sub.id)} className={`tag-pill transition-opacity ${selected ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground opacity-60 hover:opacity-80'}`}>
                              {lang === 'en' ? sub.name_en : sub.name_es}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">{t('tags')}</label>
              <input type="text" value={tagsInput} onChange={e => setTagsInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(tagsInput); } }} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
              {tags.length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">{tags.map(tag => <span key={tag} className="tag-pill bg-accent text-accent-foreground">{tag}<button onClick={() => setTags(prev => prev.filter(t => t !== tag))} className="ml-1"><X className="h-3 w-3" /></button></span>)}</div>}
            </div>
          </div>
        </div>

        <div className="bg-card rounded-2xl border border-border p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
          <h2 className="font-heading text-lg font-semibold text-primary mb-4">{t('ingredients')} *</h2>
          <textarea value={ingredients} onChange={e => setIngredients(e.target.value)} rows={8} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" />
          <p className="text-xs text-muted-foreground mt-1">{t('ingredient_helper')}</p>
        </div>

        <div className="bg-card rounded-2xl border border-border p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
          <h2 className="font-heading text-lg font-semibold text-primary mb-4">{t('steps')} *</h2>
          <textarea value={steps} onChange={e => setSteps(e.target.value)} rows={8} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" />
          <p className="text-xs text-muted-foreground mt-1">{t('step_helper')}</p>
        </div>

        <div className="bg-card rounded-2xl border border-border p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
          <h2 className="font-heading text-lg font-semibold text-primary mb-4">{t('notes_photos')}</h2>
          <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" placeholder={t('personal_notes')} />

          <div className="mt-4">
            <label className="text-sm font-medium text-foreground mb-2 block">{t('dish_photos')}</label>
            <div className="flex gap-2 flex-wrap">
              {existingDishUrls.map((url, i) => (
                <div key={`existing-${i}`} className="relative">
                  <PrivatePhoto src={url} alt="" className="w-24 h-24 object-cover rounded-xl" loading="lazy" />
                  <button onClick={() => removeExistingDish(i)} className="absolute -top-1 -right-1 bg-card rounded-full p-0.5 border border-border">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {newDishPreviews.map((url, i) => (
                <div key={`new-${i}`} className="relative">
                  <PrivatePhoto src={url} alt="" className="w-24 h-24 object-cover rounded-xl" />
                  <button onClick={() => removeNewDish(i)} className="absolute -top-1 -right-1 bg-card rounded-full p-0.5 border border-border">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
              <label className="flex items-center justify-center w-24 h-24 border-2 border-dashed border-border rounded-xl cursor-pointer hover:bg-muted/50 transition-colors">
                <Upload className="h-5 w-5 text-muted-foreground" />
                <input type="file" accept="image/*" multiple onChange={handleNewDishPhotos} className="sr-only" />
              </label>
            </div>
          </div>
        </div>

        <div className="flex gap-3 justify-end sticky bottom-4">
          <Button variant="outline" className="rounded-xl" onClick={() => navigate(-1)}>{t('cancel')}</Button>
          <Button onClick={handleSave} disabled={!canSave || saving} className="bg-primary text-primary-foreground rounded-xl">{saving ? '...' : t('save_recipe')} ▶</Button>
        </div>
      </div>
    </div>
  );
}
