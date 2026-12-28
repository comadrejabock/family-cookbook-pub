import { signedPhotoUrl } from '@/lib/privatePhotos';
import { addShownRecipes, canEditBook } from '@/lib/bookSelection';
import PrivatePhoto from '@/components/PrivatePhoto';
import { useState, useEffect } from 'react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { BookOpen, Plus, X, Search, ChevronUp, ChevronDown, Trash2, FileDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import type { Category, RecipeWithCategories } from '@/lib/types';
import { sortCategoriesByOrder } from '@/lib/types';

interface BookProject {
  id: string;
  name: string;
  description: string | null;
  language: string;
  cover_image_url: string | null;
  created_by: string | null;
  created_at: string | null;
  deleted: boolean;
}

export default function BooksPage() {
  const { t, lang } = useI18n();
  const { profile } = useAuth();
  const [books, setBooks] = useState<BookProject[]>([]);
  const [loading, setLoading] = useState(true);

  // Create modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newLang, setNewLang] = useState<'en' | 'es'>('es');
  const [creating, setCreating] = useState(false);

  // Editor
  const [editingBook, setEditingBook] = useState<BookProject | null>(null);
  const [bookRecipeIds, setBookRecipeIds] = useState<string[]>([]);
  const [allRecipes, setAllRecipes] = useState<RecipeWithCategories[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [recipeSearch, setRecipeSearch] = useState('');
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [editorLoading, setEditorLoading] = useState(false);

  // Delete modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingBookId, setDeletingBookId] = useState<string | null>(null);

  const canCreate = !!profile?.active && profile.role !== 'VIEWER';
  const editable = !!editingBook && canEditBook(profile, editingBook.created_by);
  const [selectionSaving, setSelectionSaving] = useState(false);
  const [recipeCategory, setRecipeCategory] = useState('');

  useEffect(() => { fetchBooks(); }, [profile?.id]);

  const fetchBooks = async () => {
    setLoading(true);
    let query = supabase.from('book_projects').select('*').eq('deleted', false).order('created_at', { ascending: false });
    const { data } = await query;
    if (data) setBooks(data as BookProject[]);
    setLoading(false);
  };

  const handleCreate = async () => {
    if (!newName.trim() || !profile || !canCreate) return;
    setCreating(true);
    const { data, error } = await supabase.from('book_projects').insert({
      name: newName.trim(),
      description: newDesc.trim() || null,
      language: newLang,
      created_by: profile.id,
    }).select().single();
    setCreating(false);
    if (error) {
      toast({ title: 'Error', variant: 'destructive' });
    } else {
      setShowCreateModal(false);
      setNewName(''); setNewDesc(''); setNewLang('es');
      await fetchBooks();
      if (data) openEditor(data as BookProject);
    }
  };

  const handleDeleteBook = async () => {
    const book = books.find(b => b.id === deletingBookId) || editingBook;
    if (!deletingBookId || !book || !canEditBook(profile, book.created_by)) return;
    const { error } = await supabase.from('book_projects').update({ deleted: true }).eq('id', deletingBookId);
    if (error) { toast({ title: t('error'), variant: 'destructive' }); return; }
    setShowDeleteModal(false);
    setDeletingBookId(null);
    if (editingBook?.id === deletingBookId) setEditingBook(null);
    toast({ title: t('book_deleted') });
    fetchBooks();
  };

  const openEditor = async (book: BookProject) => {
    setEditorLoading(true);
    setEditingBook(book);
    setAllRecipes([]);
    setRecipeSearch('');
    setRecipeCategory('');
    const { data: brs } = await supabase.from('book_project_recipes').select('recipe_id, position').eq('book_project_id', book.id).eq('deleted', false).order('position');
    if (brs) setBookRecipeIds(brs.map((br: any) => br.recipe_id));
    else setBookRecipeIds([]);
    const [recipesRes, catsRes] = await Promise.all([
      supabase.from('recipes').select('*, recipe_categories(category_id)').eq('is_published', true).eq('deleted', false),
      supabase.from('categories').select('*').eq('deleted', false),
    ]);
    if (recipesRes.data) {
      setAllRecipes(recipesRes.data.map((r: any) => ({ ...r, dish_photo_url: r.dish_photo_urls?.[0] || r.dish_photo_url, categories: (r.recipe_categories || []).map((rc: any) => rc.category_id) })));
    }
    if (catsRes.data) setCategories(sortCategoriesByOrder(catsRes.data as Category[]));
    setEditorLoading(false);
  };

  const saveSelection = async (newIds: string[]) => {
    if (!editingBook || !editable || selectionSaving) return;
    setSelectionSaving(true);
    const previous = bookRecipeIds;
    const removed = previous.filter(id => !newIds.includes(id));
    let error;
    if (newIds.length) {
      ({ error } = await supabase.from('book_project_recipes').upsert(newIds.map((recipe_id, position) => ({ book_project_id: editingBook.id, recipe_id, position, deleted: false })), { onConflict: 'book_project_id,recipe_id' }));
    }
    if (!error && removed.length) {
      ({ error } = await supabase.from('book_project_recipes').update({ deleted: true }).eq('book_project_id', editingBook.id).in('recipe_id', removed));
    }
    if (error) {
      toast({ title: t('error'), variant: 'destructive' });
      const { data } = await supabase.from('book_project_recipes').select('recipe_id').eq('book_project_id', editingBook.id).eq('deleted', false).order('position');
      if (data) setBookRecipeIds(data.map(r => r.recipe_id));
    } else setBookRecipeIds(newIds);
    setSelectionSaving(false);
  };

  const addRecipeToBook = (recipeId: string) => saveSelection(addShownRecipes(bookRecipeIds, [recipeId]));
  const removeRecipeFromBook = (recipeId: string) => saveSelection(bookRecipeIds.filter(id => id !== recipeId));
  const moveRecipe = (idx: number, direction: 'up' | 'down') => {
    const ids = [...bookRecipeIds];
    const target = direction === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= ids.length) return;
    [ids[idx], ids[target]] = [ids[target], ids[idx]];
    return saveSelection(ids);
  };

  const getRecipeTitle = (recipe: RecipeWithCategories, bookLang: string) => {
    return bookLang === 'en' ? (recipe.title_en || recipe.title_es || '') : (recipe.title_es || recipe.title_en || '');
  };

  const handleExportPdf = async () => {
    if (!editingBook || bookRecipeIds.length === 0 || editorLoading) return;
    setGeneratingPdf(true);

    const bl = editingBook.language as 'en' | 'es';
    const printWindow = window.open('', '_blank');
    if (!printWindow) { setGeneratingPdf(false); return; }
    let selectedRecipes: RecipeWithCategories[];
    try {
      selectedRecipes = await Promise.all(bookRecipeIds.map(id => allRecipes.find(r => r.id === id)).filter(Boolean).map(async r => ({ ...r!, dish_photo_url: r!.dish_photo_url ? await signedPhotoUrl(r!.dish_photo_url) : null })));
    } catch {
      printWindow.close();
      setGeneratingPdf(false);
      toast({ title: t('error'), variant: 'destructive' });
      return;
    }
    const heroImage = selectedRecipes.find(r => r.dish_photo_url)?.dish_photo_url || '';

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${editingBook.name}</title>
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:wght@600;700&family=Inter:wght@400;500&display=swap" rel="stylesheet">
  <style>
    @page { size: A4; margin: 50px 45px; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Inter', sans-serif; color: #1A1A1A; background: #fff; font-size: 13px; line-height: 1.6; }
    h1, h2, h3, h4 { font-family: 'Fraunces', serif; color: #2D5A47; }
    .page { page-break-after: always; min-height: 100vh; padding: 40px 0; }
    .page:last-child { page-break-after: auto; }

    /* Cover */
    .cover { display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
    .cover-image { width: 70%; max-height: 45vh; object-fit: cover; border-radius: 16px; margin-bottom: 32px; box-shadow: 0 8px 32px rgba(0,0,0,0.12); }
    .cover h1 { font-size: 36px; margin-bottom: 12px; }
    .cover p { font-size: 15px; color: #6B7280; max-width: 460px; }
    .cover .brand { font-size: 12px; color: #D96C4A; margin-top: 36px; letter-spacing: 0.1em; text-transform: uppercase; }

    /* TOC */
    .toc h2 { font-size: 24px; margin-bottom: 20px; border-bottom: 2px solid #2D5A47; padding-bottom: 8px; }
    .toc ol { padding-left: 20px; }
    .toc li { font-size: 14px; margin-bottom: 6px; color: #374151; }

    /* Recipe pages */
    .recipe-page h2 { font-size: 24px; margin-bottom: 6px; }
    .recipe-meta { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
    .recipe-meta .tag { background: #f3f4f6; padding: 2px 10px; border-radius: 999px; font-size: 10px; font-weight: 600; color: #374151; }
    .recipe-img { width: 100%; max-height: 280px; object-fit: cover; border-radius: 12px; margin-bottom: 20px; }
    .recipe-page h3 { font-size: 16px; margin: 16px 0 8px; color: #2D5A47; }
    .recipe-page ul { padding-left: 18px; margin-bottom: 12px; }
    .recipe-page ul li { margin-bottom: 3px; font-size: 13px; }
    .recipe-page ol { padding-left: 18px; margin-bottom: 12px; }
    .recipe-page ol li { margin-bottom: 6px; font-size: 13px; }
    .recipe-page .notes { font-style: italic; color: #6B7280; font-size: 12px; margin-top: 12px; padding-top: 8px; border-top: 1px solid #E5E7EB; }

    @media print {
      .no-print { display: none !important; }
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
    @media screen {
      body { max-width: 800px; margin: 0 auto; padding: 20px; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="padding:16px;text-align:center;background:#FAF9F6;border-bottom:1px solid #E5E1DA;margin-bottom:20px;">
    <button onclick="window.print()" style="padding:10px 32px;background:#2D5A47;color:#fff;border:none;border-radius:12px;cursor:pointer;font-size:14px;font-weight:600;">
      ${bl === 'es' ? '🖨 Imprimir / Guardar PDF' : '🖨 Print / Save PDF'}
    </button>
  </div>

  <div class="page cover">
    ${heroImage ? `<img src="${heroImage}" class="cover-image" alt="" />` : ''}
    <h1>${editingBook.name}</h1>
    ${editingBook.description ? `<p>${editingBook.description}</p>` : ''}
    <p class="brand">Recetario Familiar</p>
  </div>

  <div class="page toc">
    <h2>${bl === 'es' ? 'Índice' : 'Table of Contents'}</h2>
    <ol>
      ${selectedRecipes.map((r, i) => `<li>${getRecipeTitle(r, bl)}</li>`).join('\n      ')}
    </ol>
  </div>

  ${selectedRecipes.map(r => {
    const rTitle = getRecipeTitle(r, bl);
    const ingredients = (bl === 'en' ? (r.ingredients_en || r.ingredients_es || '') : (r.ingredients_es || r.ingredients_en || ''));
    const steps = (bl === 'en' ? (r.steps_en || r.steps_es || '') : (r.steps_es || r.steps_en || ''));
    const notes = (bl === 'en' ? (r.notes_en || r.notes_es) : (r.notes_es || r.notes_en));
    const tags = r.tags || [];
    const catNames = r.categories.map(cid => {
      const cat = categories.find(c => c.id === cid);
      return cat ? (bl === 'en' ? cat.name_en : cat.name_es) : '';
    }).filter(Boolean);

    return `
  <div class="page recipe-page">
    <h2>${rTitle}</h2>
    <div class="recipe-meta">
      ${catNames.map(n => `<span class="tag">${n}</span>`).join('')}
      ${tags.map(tg => `<span class="tag">${tg}</span>`).join('')}
    </div>
    ${r.dish_photo_url ? `<img src="${r.dish_photo_url}" class="recipe-img" alt="${rTitle}" />` : ''}
    <h3>${bl === 'es' ? 'Ingredientes' : 'Ingredients'}</h3>
    <ul>${ingredients.split('\n').filter(Boolean).map(l => `<li>${l}</li>`).join('')}</ul>
    <h3>${bl === 'es' ? 'Instrucciones' : 'Steps'}</h3>
    <ol>${steps.split('\n').filter(Boolean).map(l => `<li>${l}</li>`).join('')}</ol>
    ${notes ? `<p class="notes">${notes}</p>` : ''}
  </div>`;
  }).join('\n')}
</body>
</html>`;

    printWindow.document.write(html);
    printWindow.document.close();
    setGeneratingPdf(false);
  };

  const shownRecipes = allRecipes.filter(r => {
    if (recipeCategory && !r.categories.includes(recipeCategory)) return false;
    if (!recipeSearch) return true;
    const q = recipeSearch.toLowerCase();
    const title = (editingBook?.language === 'en' ? (r.title_en || r.title_es) : (r.title_es || r.title_en)) || '';
    const tagStr = (r.tags || []).join(' ');
    return `${title} ${tagStr}`.toLowerCase().includes(q);
  });

  const filteredAvailable = shownRecipes.filter(r => !bookRecipeIds.includes(r.id));
  const allShownSelected = shownRecipes.length > 0 && shownRecipes.every(r => bookRecipeIds.includes(r.id));

  // Book editor view
  if (editingBook) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <button onClick={() => { setEditingBook(null); fetchBooks(); }} className="text-sm text-muted-foreground hover:text-foreground mb-4 inline-flex items-center gap-1">
          ← {t('my_books')}
        </button>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="font-heading text-3xl font-bold text-primary">{editingBook.name}</h1>
            {editingBook.description && <p className="text-muted-foreground text-sm mt-1">{editingBook.description}</p>}
            <span className="tag-pill bg-primary text-primary-foreground mt-2 inline-block">{editingBook.language === 'es' ? 'Español' : 'English'}</span>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleExportPdf} disabled={bookRecipeIds.length === 0 || generatingPdf || editorLoading} className="bg-accent text-accent-foreground rounded-xl">
              <FileDown className="h-4 w-4 mr-2" />
              {t('export_pdf')}
            </Button>
            {editable && <Button
              variant="outline"
              className="rounded-xl border-destructive text-destructive hover:bg-destructive/10"
              onClick={() => { setDeletingBookId(editingBook.id); setShowDeleteModal(true); }}
            >
              <Trash2 className="h-4 w-4 mr-1" />{t('delete')}
            </Button>}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Selected recipes */}
          <div className="bg-card rounded-2xl border border-border p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
            <h2 className="font-heading text-lg font-semibold text-primary mb-4">
              {t('selected_recipes')} ({bookRecipeIds.length})
            </h2>
            {bookRecipeIds.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('add_recipes_prompt')}</p>
            ) : (
              <ul className="space-y-2">
                {bookRecipeIds.map((rid, idx) => {
                  const r = allRecipes.find(rec => rec.id === rid);
                  if (!r) return null;
                  return (
                    <li key={rid} className="flex items-center gap-2 bg-background rounded-lg p-2 border border-border">
                      {r.dish_photo_url ? (
                        <PrivatePhoto src={r.dish_photo_url} alt="" className="w-10 h-10 rounded object-cover flex-shrink-0" />
                      ) : (
                        <div className="w-10 h-10 rounded bg-muted flex items-center justify-center flex-shrink-0"><span className="text-lg">🍽</span></div>
                      )}
                      <span className="text-sm font-medium flex-1 truncate">{getRecipeTitle(r, editingBook.language)}</span>
                      {editable && <div className="flex gap-1">
                        <button onClick={() => moveRecipe(idx, 'up')} disabled={idx === 0} className="p-1 hover:bg-muted rounded disabled:opacity-30"><ChevronUp className="h-3 w-3" /></button>
                        <button onClick={() => moveRecipe(idx, 'down')} disabled={idx === bookRecipeIds.length - 1} className="p-1 hover:bg-muted rounded disabled:opacity-30"><ChevronDown className="h-3 w-3" /></button>
                        <button onClick={() => removeRecipeFromBook(rid)} className="p-1 hover:bg-destructive/10 rounded text-destructive"><Trash2 className="h-3 w-3" /></button>
                      </div>}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Available recipes */}
          {editable && <div className="bg-card rounded-2xl border border-border p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
            <h2 className="font-heading text-lg font-semibold text-primary mb-4">
              {t('available_recipes')}
            </h2>
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={recipeSearch}
                onChange={e => setRecipeSearch(e.target.value)}
                placeholder={t('search_recipes')}
                className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <select aria-label={t('categories')} value={recipeCategory} onChange={e => setRecipeCategory(e.target.value)} className="w-full mb-3 p-2 border border-border rounded-lg bg-background">
              <option value="">{t('all')}</option>
              {categories.map(c => <option key={c.id} value={c.id}>{lang === 'en' ? c.name_en : c.name_es}</option>)}
            </select>
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={allShownSelected} disabled={selectionSaving || !shownRecipes.length} onChange={e => saveSelection(e.target.checked ? addShownRecipes(bookRecipeIds, shownRecipes.map(r => r.id)) : bookRecipeIds.filter(id => !shownRecipes.some(r => r.id === id)))} />
                {t('select_all_recipes')}
              </label>
              <Button variant="ghost" disabled={selectionSaving || !bookRecipeIds.length} onClick={() => saveSelection([])}>{t('clear_book_recipes')}</Button>
              <p className="text-sm text-muted-foreground" role="status">{t('book_selected_count', { count: String(bookRecipeIds.length) })}</p>
            </div>
            <ul className="space-y-2 max-h-96 overflow-y-auto">
              {filteredAvailable.map(r => (
                <li key={r.id} className="flex items-center gap-2 bg-background rounded-lg p-2 border border-border hover:border-primary/30 transition-colors">
                  {r.dish_photo_url ? (
                    <PrivatePhoto src={r.dish_photo_url} alt="" className="w-10 h-10 rounded object-cover flex-shrink-0" />
                  ) : (
                    <div className="w-10 h-10 rounded bg-muted flex items-center justify-center flex-shrink-0"><span className="text-lg">🍽</span></div>
                  )}
                  <div className="flex-1 min-w-0">
                    <span className="text-sm font-medium truncate block">{getRecipeTitle(r, editingBook.language)}</span>
                    <div className="flex gap-1 mt-0.5">
                      {r.categories.slice(0, 2).map(cid => {
                        const cat = categories.find(c => c.id === cid);
                        return cat ? <span key={cid} className="text-[10px] text-muted-foreground">{editingBook.language === 'en' ? cat.name_en : cat.name_es}</span> : null;
                      })}
                    </div>
                  </div>
                  <Button size="sm" variant="outline" className="rounded-lg text-xs" onClick={() => addRecipeToBook(r.id)}>
                    <Plus className="h-3 w-3 mr-1" />{t('add')}
                  </Button>
                </li>
              ))}
              {filteredAvailable.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">{t('no_recipes')}</p>
              )}
            </ul>
          </div>}
        </div>

        {/* Delete book modal */}
        {showDeleteModal && (
          <div className="fixed inset-0 z-50 bg-foreground/60 flex items-center justify-center p-4">
            <div className="bg-card rounded-2xl p-6 max-w-sm w-full shadow-2xl">
              <p className="text-foreground font-medium mb-4">{t('confirm_delete_book')}</p>
              <div className="flex gap-3 justify-end">
                <Button variant="outline" onClick={() => { setShowDeleteModal(false); setDeletingBookId(null); }}>{t('cancel')}</Button>
                <Button className="bg-destructive text-destructive-foreground" onClick={handleDeleteBook}>{t('delete_book')}</Button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <BookOpen className="h-6 w-6 text-primary" />
          <h1 className="font-heading text-3xl font-bold text-primary">{t('my_books')}</h1>
        </div>
        {canCreate && <Button onClick={() => setShowCreateModal(true)} className="bg-primary text-primary-foreground rounded-xl">
          <Plus className="h-4 w-4 mr-2" />
          {t('new_book')}
        </Button>}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2].map(i => <Skeleton key={i} className="h-40 rounded-2xl" />)}
        </div>
      ) : books.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {books.map(book => (
            <div key={book.id} className="bg-card rounded-2xl border border-border p-6 text-left hover:shadow-lg transition-shadow relative" style={{ boxShadow: 'var(--shadow-card)' }}>
              <button onClick={() => openEditor(book)} className="text-left w-full">
                <div className="flex items-center gap-3 mb-3">
                  <BookOpen className="h-8 w-8 text-primary" />
                  <span className="tag-pill bg-primary text-primary-foreground text-xs">{book.language === 'es' ? 'ES' : 'EN'}</span>
                </div>
                <h3 className="font-heading text-lg font-semibold text-primary mb-1">{book.name}</h3>
                {book.description && <p className="text-sm text-muted-foreground line-clamp-2">{book.description}</p>}
              </button>
              {canEditBook(profile, book.created_by) && <button
                onClick={() => { setDeletingBookId(book.id); setShowDeleteModal(true); }}
                className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>}
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-16">
          <span className="text-5xl mb-4 block">📚</span>
          <p className="text-muted-foreground mb-4">{t('empty_books')}</p>
          {canCreate && <Button onClick={() => setShowCreateModal(true)} className="bg-primary text-primary-foreground rounded-xl">
            <Plus className="h-4 w-4 mr-2" />{t('create_first_book')}
          </Button>}
        </div>
      )}

      {/* Delete book modal */}
      {showDeleteModal && !editingBook && (
        <div className="fixed inset-0 z-50 bg-foreground/60 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <p className="text-foreground font-medium mb-4">{t('confirm_delete_book')}</p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" onClick={() => { setShowDeleteModal(false); setDeletingBookId(null); }}>{t('cancel')}</Button>
              <Button className="bg-destructive text-destructive-foreground" onClick={handleDeleteBook}>{t('delete_book')}</Button>
            </div>
          </div>
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-foreground/60 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-heading text-lg font-semibold text-primary">{t('new_book')}</h3>
              <button onClick={() => setShowCreateModal(false)}><X className="h-5 w-5 text-muted-foreground" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-foreground mb-1 block">{t('name')} *</label>
                <input type="text" value={newName} onChange={e => setNewName(e.target.value)} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1 block">{t('description')}</label>
                <textarea value={newDesc} onChange={e => setNewDesc(e.target.value)} rows={2} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1 block">{t('language')}</label>
                <select value={newLang} onChange={e => setNewLang(e.target.value as 'en' | 'es')} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
                  <option value="es">Español</option>
                  <option value="en">English</option>
                </select>
              </div>
              <Button onClick={handleCreate} disabled={creating || !newName.trim()} className="w-full bg-primary text-primary-foreground rounded-xl">
                {creating ? '...' : t('create_book')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
