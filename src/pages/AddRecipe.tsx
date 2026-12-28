import { signedPhotoUrl } from '@/lib/privatePhotos';
import PrivatePhoto from '@/components/PrivatePhoto';
import { useState, useEffect, useMemo } from 'react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { Camera, Mic, Pencil, X, Loader2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useSpeechToText } from '@/hooks/useSpeechToText';
import { toast } from '@/hooks/use-toast';
import type { Category, Subcategory } from '@/lib/types';
import { sortCategoriesByOrder } from '@/lib/types';

type InputMethod = 'photo' | 'voice' | 'manual';

export default function AddRecipePage() {
  const { t, lang } = useI18n();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [method, setMethod] = useState<InputMethod>('photo');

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
  const [saving, setSaving] = useState(false);
  const [detectedLang, setDetectedLang] = useState<'en' | 'es' | null>(null);

  // Multiple dish photos
  const [dishPhotos, setDishPhotos] = useState<File[]>([]);
  const [dishPhotoPreviews, setDishPhotoPreviews] = useState<string[]>([]);

  // Photo OCR
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [extracted, setExtracted] = useState(false);

  // Voice
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const { isListening, startListening, stopListening } = useSpeechToText({
    lang: lang === 'es' ? 'es-ES' : 'en-US',
    onResult: (text) => setVoiceTranscript(prev => prev + '\n' + text),
    onError: () => { toast({ title: t('voice_not_supported'), variant: 'destructive' }); },
  });

  useEffect(() => {
    Promise.all([
      supabase.from('categories').select('*').eq('deleted', false),
      supabase.from('subcategories').select('*').eq('deleted', false),
    ]).then(([catsRes, subsRes]) => {
      if (catsRes.data) setCategories(sortCategoriesByOrder(catsRes.data as Category[]));
      if (subsRes.data) setAllSubcategories(subsRes.data as Subcategory[]);
    });
  }, []);

  const availableSubcategories = useMemo(() => {
    if (selectedCategories.length === 0) return [];
    return allSubcategories
      .filter(s => selectedCategories.includes(s.category_id))
      .sort((a, b) => a.position - b.position);
  }, [selectedCategories, allSubcategories]);

  // Remove subcategories whose parent category was deselected
  useEffect(() => {
    const validSubIds = new Set(availableSubcategories.map(s => s.id));
    setSelectedSubcategories(prev => prev.filter(id => validSubIds.has(id)));
  }, [availableSubcategories]);

  const canSave = title.trim() && ingredients.trim() && steps.trim();

  const handleDishPhotosChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const valid = files.filter(f => {
      if (f.size > 10 * 1024 * 1024) {
        toast({ title: t('image_too_large'), variant: 'destructive' });
        return false;
      }
      return true;
    });
    setDishPhotos(prev => [...prev, ...valid]);
    setDishPhotoPreviews(prev => [...prev, ...valid.map(f => URL.createObjectURL(f))]);
  };

  const removeDishPhoto = (idx: number) => {
    setDishPhotos(prev => prev.filter((_, i) => i !== idx));
    setDishPhotoPreviews(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (!canSave || !profile?.active || profile.role === 'VIEWER') return;
    setSaving(true);

    // Upload dish photos
    const dishPhotoUrls: string[] = [];
    for (const file of dishPhotos) {
      const path = `${Date.now()}-${file.name}`;
      const { error: upErr } = await supabase.storage.from('dish-photos').upload(path, file);
      if (!upErr) {
        const { data: urlData } = supabase.storage.from('dish-photos').getPublicUrl(path);
        dishPhotoUrls.push(urlData.publicUrl);
      }
    }

    const mainLang = detectedLang || (profile.preferred_lang as 'en' | 'es') || 'es';
    const isEs = mainLang === 'es';

    const recipeData: any = {
      title_es: isEs ? title : null,
      title_en: isEs ? null : title,
      description_es: isEs ? description : null,
      description_en: isEs ? null : description,
      ingredients_es: isEs ? ingredients : null,
      ingredients_en: isEs ? null : ingredients,
      steps_es: isEs ? steps : null,
      steps_en: isEs ? null : steps,
      notes_es: isEs ? notes : null,
      notes_en: isEs ? null : notes,
      main_language: mainLang,
      tags,
      created_by: profile.id,
      notebook_photo_urls: photoUrls,
      dish_photo_url: dishPhotoUrls[0] || null,
      dish_photo_urls: dishPhotoUrls,
      is_published: true,
    };

    // Auto-translate
    try {
      const fields = { title, description, ingredients, steps, notes };
      const res = await supabase.functions.invoke('translate-recipe', {
        body: { fields, fromLang: mainLang, toLang: isEs ? 'en' : 'es' },
      });
      const translated = res.data;
      if (translated && !translated.error) {
        if (isEs) {
          recipeData.title_en = translated.title || null;
          recipeData.description_en = translated.description || null;
          recipeData.ingredients_en = translated.ingredients || null;
          recipeData.steps_en = translated.steps || null;
          recipeData.notes_en = translated.notes || null;
        } else {
          recipeData.title_es = translated.title || null;
          recipeData.description_es = translated.description || null;
          recipeData.ingredients_es = translated.ingredients || null;
          recipeData.steps_es = translated.steps || null;
          recipeData.notes_es = translated.notes || null;
        }
      }
    } catch (e) {
      console.warn('Translation failed, saving without translation:', e);
    }

    const { data: inserted, error } = await supabase.from('recipes').insert(recipeData).select().single();
    if (error) {
      toast({ title: t('error_saving'), variant: 'destructive' });
      setSaving(false);
      return;
    }

    if (selectedCategories.length > 0 && inserted) {
      await supabase.from('recipe_categories').insert(
        selectedCategories.map(catId => ({ recipe_id: inserted.id, category_id: catId }))
      );
    }

    if (selectedSubcategories.length > 0 && inserted) {
      await supabase.from('recipe_subcategories').insert(
        selectedSubcategories.map(subId => ({ recipe_id: inserted.id, subcategory_id: subId }))
      );
    }

    toast({ title: t('recipe_saved') });
    navigate(`/recipes/${inserted.id}`);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setPhotos(prev => [...prev, ...files]);
  };

  const handleExtract = async () => {
    if (photos.length === 0 || !profile?.active || profile.role === 'VIEWER') return;
    setExtracting(true);

    const urls: string[] = [];
    for (const file of photos) {
      const path = `${Date.now()}-${file.name}`;
      const { error } = await supabase.storage.from('notebook-photos').upload(path, file);
      if (!error) {
        const { data: urlData } = supabase.storage.from('notebook-photos').getPublicUrl(path);
        urls.push(urlData.publicUrl);
      }
    }
    setPhotoUrls(urls);

    const { data, error } = await supabase.functions.invoke('extract-recipe', {
      body: { imageUrls: await Promise.all(urls.map(signedPhotoUrl)) },
    });

    if (error || !data || data.error) {
      toast({ title: t('ocr_error'), variant: 'destructive' });
      setExtracting(false);
      return;
    }

    const dl = data.detected_language === 'en' ? 'en' : 'es';
    setDetectedLang(dl);

    setTitle(data.title || '');
    setDescription(data.description || '');
    setIngredients(Array.isArray(data.ingredients) ? data.ingredients.join('\n') : '');
    setSteps(Array.isArray(data.steps) ? data.steps.join('\n') : '');
    setNotes(data.notes || '');
    setExtracted(true);
    setExtracting(false);
    setMethod('manual');
    toast({ title: t('extracted_success') });
  };

  const toggleCategory = (catId: string) => {
    setSelectedCategories(prev =>
      prev.includes(catId) ? prev.filter(c => c !== catId) : [...prev, catId]
    );
  };

  const toggleSubcategory = (subId: string) => {
    setSelectedSubcategories(prev =>
      prev.includes(subId) ? prev.filter(s => s !== subId) : [...prev, subId]
    );
  };

  const addTag = (val: string) => {
    const trimmed = val.trim();
    if (trimmed && !tags.includes(trimmed)) setTags(prev => [...prev, trimmed]);
    setTagsInput('');
  };

  const tabs: { id: InputMethod; label: string; icon: typeof Camera }[] = [
    { id: 'photo', label: t('from_photo'), icon: Camera },
    { id: 'voice', label: t('voice_dictation'), icon: Mic },
    { id: 'manual', label: t('type_manually'), icon: Pencil },
  ];

  // Group subcategories by category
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

  if (!profile?.active || profile.role === 'VIEWER') return null;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="font-heading text-3xl font-bold text-primary mb-6">{t('new_recipe')}</h1>

      {extracted && (
        <div className="bg-primary/10 border border-primary/20 rounded-xl p-4 mb-6">
          <p className="text-sm text-primary font-medium">{t('extracted_success')}</p>
        </div>
      )}

      <div className="flex gap-1 bg-muted rounded-xl p-1 mb-8">
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setMethod(tab.id)} className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-colors ${method === tab.id ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
            <tab.icon className="h-4 w-4" /><span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Photo OCR tab */}
      {method === 'photo' && (
        <div className="mb-8">
          <label className="block border-2 border-dashed border-accent rounded-2xl p-12 text-center cursor-pointer hover:bg-accent/5 transition-colors">
            <Camera className="h-12 w-12 text-accent mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">{t('upload_photos')}</p>
            <input type="file" multiple accept="image/*" onChange={handlePhotoUpload} className="sr-only" />
          </label>
          {photos.length > 0 && (
            <div className="flex gap-2 mt-4 flex-wrap">
              {photos.map((f, i) => (
                <div key={i} className="relative">
                  <PrivatePhoto src={URL.createObjectURL(f)} alt="" className="w-20 h-20 object-cover rounded-lg" />
                  <button onClick={() => setPhotos(prev => prev.filter((_, j) => j !== i))} className="absolute -top-1 -right-1 bg-card rounded-full p-0.5 border border-border">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <Button onClick={handleExtract} disabled={photos.length === 0 || extracting} className="w-full mt-4 bg-primary text-primary-foreground rounded-xl">
            {extracting ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />{t('analyzing')}</> : t('extract_recipe')}
          </Button>
        </div>
      )}

      {/* Voice tab */}
      {method === 'voice' && (
        <div className="mb-8">
          <div className="bg-card rounded-2xl border border-border p-8 text-center" style={{ boxShadow: 'var(--shadow-card)' }}>
            <p className="text-xs italic text-muted-foreground mb-6">{t('voice_tip')}</p>
            <button onClick={isListening ? stopListening : startListening} className={`w-20 h-20 rounded-full mx-auto flex items-center justify-center transition-colors ${isListening ? 'bg-accent mic-pulse' : 'bg-primary hover:bg-primary/90'}`}>
              <Mic className="h-8 w-8 text-primary-foreground" />
            </button>
            <p className="text-sm text-muted-foreground mt-4">{isListening ? t('voice_listening') : t('voice_start')}</p>
            {voiceTranscript && (
              <>
                <textarea readOnly value={voiceTranscript} className="w-full mt-4 p-3 bg-muted rounded-lg text-sm min-h-[100px] resize-none" />
                <Button onClick={() => { setIngredients(voiceTranscript); setMethod('manual'); }} className="mt-3 bg-primary text-primary-foreground rounded-xl">{t('voice_use_text')}</Button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Manual form */}
      {(method === 'manual') && (
        <div className="space-y-6">
          {/* Info */}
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
              {/* Categories */}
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
              {/* Tags */}
              <div>
                <label className="text-sm font-medium text-foreground mb-1 block">{t('tags')}</label>
                <input type="text" value={tagsInput} onChange={e => setTagsInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(tagsInput); } }} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" placeholder={lang === 'es' ? 'Escribe y presiona Enter...' : 'Type and press Enter...'} />
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {tags.map(tag => (
                      <span key={tag} className="tag-pill bg-accent text-accent-foreground">
                        {tag}
                        <button onClick={() => setTags(prev => prev.filter(t => t !== tag))} className="ml-1"><X className="h-3 w-3" /></button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Ingredients */}
          <div className="bg-card rounded-2xl border border-border p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
            <h2 className="font-heading text-lg font-semibold text-primary mb-4">{t('ingredients')} *</h2>
            <textarea value={ingredients} onChange={e => setIngredients(e.target.value)} rows={8} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" placeholder={lang === 'es' ? '2 tazas de harina\n1 taza de azúcar\n...' : '2 cups flour\n1 cup sugar\n...'} />
            <p className="text-xs text-muted-foreground mt-1">{t('ingredient_helper')}</p>
          </div>

          {/* Steps */}
          <div className="bg-card rounded-2xl border border-border p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
            <h2 className="font-heading text-lg font-semibold text-primary mb-4">{t('steps')} *</h2>
            <textarea value={steps} onChange={e => setSteps(e.target.value)} rows={8} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" />
            <p className="text-xs text-muted-foreground mt-1">{t('step_helper')}</p>
          </div>

          {/* Dish Photos + Notes */}
          <div className="bg-card rounded-2xl border border-border p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
            <h2 className="font-heading text-lg font-semibold text-primary mb-4">{t('notes_photos')}</h2>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" placeholder={t('personal_notes')} />

            <div className="mt-4">
              <label className="text-sm font-medium text-foreground mb-2 block">{t('dish_photos')}</label>
              <div className="flex gap-2 flex-wrap">
                {dishPhotoPreviews.map((url, i) => (
                  <div key={i} className="relative">
                    <PrivatePhoto src={url} alt="" className="w-24 h-24 object-cover rounded-xl" />
                    <button onClick={() => removeDishPhoto(i)} className="absolute -top-1 -right-1 bg-card rounded-full p-0.5 border border-border">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                <label className="flex items-center justify-center w-24 h-24 border-2 border-dashed border-border rounded-xl cursor-pointer hover:bg-muted/50 transition-colors">
                  <Upload className="h-5 w-5 text-muted-foreground" />
                  <input type="file" accept="image/*" multiple onChange={handleDishPhotosChange} className="sr-only" />
                </label>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 justify-end sticky bottom-4">
            <Button variant="outline" className="rounded-xl" onClick={() => navigate('/')}>{t('cancel')}</Button>
            <Button onClick={handleSave} disabled={!canSave || saving} className="bg-primary text-primary-foreground rounded-xl">
              {saving ? '...' : t('save_recipe')} ▶
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
