import { useState, useEffect } from 'react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { Shield, Users, Mail, Tag, X, Plus, Copy, Link, Check, ChevronDown, ChevronRight, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import { Navigate } from 'react-router-dom';
import type { Subcategory } from '@/lib/types';

type AdminTab = 'users' | 'invitations' | 'categories';

export default function AdminPage() {
  const { t, lang } = useI18n();
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [users, setUsers] = useState<any[]>([]);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);

  // Invite modal
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<string>('VIEWER');
  const [inviting, setInviting] = useState(false);
  const [lastInviteLink, setLastInviteLink] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [resetLinkUser, setResetLinkUser] = useState<{ email: string; link: string } | null>(null);
  const [generatingResetFor, setGeneratingResetFor] = useState<string | null>(null);
  const [resetCopied, setResetCopied] = useState(false);

  // Category modal
  const [showCatModal, setShowCatModal] = useState(false);
  const [catNameEn, setCatNameEn] = useState('');
  const [catNameEs, setCatNameEs] = useState('');
  const [catColor, setCatColor] = useState('#D96C4A');
  const [catSortOrder, setCatSortOrder] = useState(50);
  const [editCatId, setEditCatId] = useState<string | null>(null);
  const [savingCat, setSavingCat] = useState(false);

  // Subcategories
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [expandedCatId, setExpandedCatId] = useState<string | null>(null);
  const [showSubModal, setShowSubModal] = useState(false);
  const [editSubId, setEditSubId] = useState<string | null>(null);
  const [subNameEn, setSubNameEn] = useState('');
  const [subNameEs, setSubNameEs] = useState('');
  const [subPosition, setSubPosition] = useState(0);
  const [subParentCatId, setSubParentCatId] = useState('');
  const [savingSub, setSavingSub] = useState(false);
  const [subRecipeCount, setSubRecipeCount] = useState(0);
  const [showDeleteSubConfirm, setShowDeleteSubConfirm] = useState<string | null>(null);

  useEffect(() => { if (profile?.role === 'ADMIN') fetchAll(); }, [activeTab, profile]);

  if (!profile || profile.role !== 'ADMIN') return <Navigate to="/" replace />;

  const fetchAll = async () => {
    if (activeTab === 'users') {
      const { data } = await supabase.from('profiles').select('*');
      if (data) setUsers(data);
    } else if (activeTab === 'invitations') {
      const { data } = await supabase.from('invitations').select('*').eq('deleted', false).order('created_at', { ascending: false });
      if (data) setInvitations(data);
    } else {
      const [catsRes, subsRes] = await Promise.all([
        supabase.from('categories').select('*').eq('deleted', false).order('sort_order'),
        supabase.from('subcategories').select('*').eq('deleted', false).order('position'),
      ]);
      if (catsRes.data) setCategories(catsRes.data);
      if (subsRes.data) setSubcategories(subsRes.data as Subcategory[]);
    }
  };

  const handleInvite = async () => {
    if (!inviteEmail.trim()) return;
    setInviting(true);
    setLastInviteLink('');
    const token = crypto.randomUUID();
    const { error } = await supabase.from('invitations').insert({
      email: inviteEmail.trim(),
      role_to_assign: inviteRole as any,
      invited_by: profile.id,
      token,
    });
    setInviting(false);
    if (error) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } else {
      const appUrl = 'https://sandyscookbook.lovable.app';
      const link = `${appUrl}/accept-invite?token=${token}`;
      setLastInviteLink(link);
      toast({ title: t('invite_created') });
      fetchAll();
    }
  };

  const getInviteLink = (token: string) => `https://sandyscookbook.lovable.app/accept-invite?token=${token}`;

  const copyToClipboard = async (text: string, invId?: string) => {
    await navigator.clipboard.writeText(text);
    if (invId) { setCopiedId(invId); setTimeout(() => setCopiedId(null), 2000); }
    toast({ title: t('link_copied') });
  };

  const cancelInvite = async (id: string) => {
    await supabase.from('invitations').update({ status: 'CANCELLED' }).eq('id', id);
    fetchAll();
  };

  const updateUserRole = async (userId: string, role: string) => {
    await supabase.from('profiles').update({ role: role as any }).eq('id', userId);
    fetchAll();
  };

  const toggleUserActive = async (userId: string, active: boolean) => {
    await supabase.from('profiles').update({ active }).eq('id', userId);
    fetchAll();
  };

  const openEditCat = (cat: any) => {
    setEditCatId(cat.id);
    setCatNameEn(cat.name_en);
    setCatNameEs(cat.name_es);
    setCatColor(cat.color_hex || '#D96C4A');
    setCatSortOrder(cat.sort_order ?? 50);
    setShowCatModal(true);
  };

  const handleSaveCat = async () => {
    if (!catNameEn.trim() || !catNameEs.trim()) return;
    setSavingCat(true);
    const data: any = { name_en: catNameEn.trim(), name_es: catNameEs.trim(), color_hex: catColor || null, sort_order: catSortOrder };
    if (editCatId) {
      await supabase.from('categories').update(data).eq('id', editCatId);
    } else {
      await supabase.from('categories').insert(data);
    }
    setSavingCat(false);
    setShowCatModal(false);
    setEditCatId(null);
    setCatNameEn(''); setCatNameEs(''); setCatColor('#D96C4A'); setCatSortOrder(50);
    fetchAll();
  };

  const deleteCat = async (id: string) => {
    if (!confirm(lang === 'es' ? '¿Eliminar esta categoría?' : 'Delete this category?')) return;
    await supabase.from('categories').update({ deleted: true }).eq('id', id);
    fetchAll();
  };

  // Subcategory CRUD
  const openAddSub = (catId: string) => {
    const catSubs = subcategories.filter(s => s.category_id === catId);
    setEditSubId(null);
    setSubNameEn('');
    setSubNameEs('');
    setSubPosition(catSubs.length > 0 ? Math.max(...catSubs.map(s => s.position)) + 1 : 1);
    setSubParentCatId(catId);
    setShowSubModal(true);
  };

  const openEditSub = (sub: Subcategory) => {
    setEditSubId(sub.id);
    setSubNameEn(sub.name_en);
    setSubNameEs(sub.name_es);
    setSubPosition(sub.position);
    setSubParentCatId(sub.category_id);
    setShowSubModal(true);
  };

  const handleSaveSub = async () => {
    if (!subNameEn.trim() || !subNameEs.trim() || !subParentCatId) return;
    setSavingSub(true);
    const data = { name_en: subNameEn.trim(), name_es: subNameEs.trim(), position: subPosition, category_id: subParentCatId };
    if (editSubId) {
      await supabase.from('subcategories').update(data).eq('id', editSubId);
    } else {
      await supabase.from('subcategories').insert(data);
    }
    setSavingSub(false);
    setShowSubModal(false);
    fetchAll();
  };

  const confirmDeleteSub = async (subId: string) => {
    const { data } = await supabase.from('recipe_subcategories').select('recipe_id').eq('subcategory_id', subId);
    setSubRecipeCount(data?.length || 0);
    setShowDeleteSubConfirm(subId);
  };

  const executeDeleteSub = async () => {
    if (!showDeleteSubConfirm) return;
    await supabase.from('subcategories').update({ deleted: true }).eq('id', showDeleteSubConfirm);
    setShowDeleteSubConfirm(null);
    fetchAll();
  };

  const handleGenerateResetLink = async (userId: string, email: string) => {
    setGeneratingResetFor(userId);
    try {
      const { data, error } = await supabase.functions.invoke('admin-reset-link', {
        body: { email, redirectTo: `${window.location.origin}/reset-password` },
      });
      if (error || !data?.action_link) {
        toast({ title: t('reset_link_error'), variant: 'destructive' });
      } else {
        setResetLinkUser({ email, link: data.action_link });
        setResetCopied(false);
        try {
          await navigator.clipboard.writeText(data.action_link);
          setResetCopied(true);
          toast({ title: t('reset_link_generated') });
        } catch { /* clipboard might be blocked */ }
      }
    } finally {
      setGeneratingResetFor(null);
    }
  };

  const tabs: { id: AdminTab; label: string; icon: typeof Users }[] = [
    { id: 'users', label: t('users'), icon: Users },
    { id: 'invitations', label: t('invitations'), icon: Mail },
    { id: 'categories', label: t('categories'), icon: Tag },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6 sm:mb-8">
        <Shield className="h-6 w-6 text-primary" />
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-primary">{t('admin')}</h1>
      </div>

      <div className="flex gap-1 bg-muted rounded-xl p-1 mb-6 sm:mb-8">
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-1 rounded-lg text-xs sm:text-sm font-medium transition-colors ${activeTab === tab.id ? 'bg-card text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
            <tab.icon className="h-4 w-4 shrink-0" /><span className="truncate">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Users */}
      {activeTab === 'users' && (
        <div className="bg-card rounded-2xl border border-border overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
          {users.length > 0 ? (
            <>
            {/* Desktop table */}
            <table className="w-full text-sm hidden md:table">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left p-4 font-medium text-muted-foreground">{t('name')}</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">{t('email')}</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">{t('role')}</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">{t('active')}</th>
                  <th className="text-right p-4 font-medium text-muted-foreground"></th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id} className="border-b border-border">
                    <td className="p-4 font-medium">{u.name}</td>
                    <td className="p-4 text-muted-foreground">{u.email}</td>
                    <td className="p-4">
                      <select value={u.role} onChange={e => updateUserRole(u.id, e.target.value)} className="text-xs px-2 py-1 bg-background border border-border rounded">
                        <option value="ADMIN">ADMIN</option>
                        <option value="RECIPE_OWNER">RECIPE_OWNER</option>
                        <option value="VIEWER">VIEWER</option>
                      </select>
                    </td>
                    <td className="p-4">
                      <button onClick={() => toggleUserActive(u.id, !u.active)} className={`inline-block w-3 h-3 rounded-full ${u.active ? 'bg-primary' : 'bg-muted-foreground'}`} />
                    </td>
                    <td className="p-4 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleGenerateResetLink(u.id, u.email)}
                        disabled={generatingResetFor === u.id}
                        className="text-xs"
                      >
                        <KeyRound className="h-3.5 w-3.5 mr-1.5" />
                        {generatingResetFor === u.id ? '...' : t('generate_reset_link')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-border">
              {users.map(u => (
                <div key={u.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{u.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                    </div>
                    <button onClick={() => toggleUserActive(u.id, !u.active)} className={`inline-block w-3 h-3 rounded-full mt-1.5 shrink-0 ${u.active ? 'bg-primary' : 'bg-muted-foreground'}`} aria-label={t('active')} />
                  </div>
                  <select value={u.role} onChange={e => updateUserRole(u.id, e.target.value)} className="text-xs px-2 py-1.5 bg-background border border-border rounded w-full">
                    <option value="ADMIN">ADMIN</option>
                    <option value="RECIPE_OWNER">RECIPE_OWNER</option>
                    <option value="VIEWER">VIEWER</option>
                  </select>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleGenerateResetLink(u.id, u.email)}
                    disabled={generatingResetFor === u.id}
                    className="text-xs w-full"
                  >
                    <KeyRound className="h-3.5 w-3.5 mr-1.5" />
                    {generatingResetFor === u.id ? '...' : t('generate_reset_link')}
                  </Button>
                </div>
              ))}
            </div>
            </>
          ) : (
            <div className="p-12 text-center">
              <Users className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground text-sm">{lang === 'es' ? 'No hay usuarios registrados.' : 'No registered users.'}</p>
            </div>
          )}
        </div>
      )}

      {/* Invitations */}
      {activeTab === 'invitations' && (
        <div>
          <div className="flex justify-end mb-4">
            <Button onClick={() => setShowInviteModal(true)} className="bg-primary text-primary-foreground rounded-xl"><Plus className="h-4 w-4 mr-2" />{t('invite_user')}</Button>
          </div>
          {invitations.length > 0 ? (
            <div className="bg-card rounded-2xl border border-border overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
              {/* Desktop table */}
              <table className="w-full text-sm hidden md:table">
                <thead>
                  <tr className="border-b border-border bg-muted/50">
                    <th className="text-left p-4 font-medium text-muted-foreground">{t('email')}</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">{t('role')}</th>
                    <th className="text-left p-4 font-medium text-muted-foreground">{t('status')}</th>
                    <th className="text-left p-4 font-medium text-muted-foreground"></th>
                  </tr>
                </thead>
                <tbody>
                  {invitations.map(inv => (
                    <tr key={inv.id} className="border-b border-border">
                      <td className="p-4">{inv.email}</td>
                      <td className="p-4"><span className="tag-pill bg-primary text-primary-foreground">{inv.role_to_assign}</span></td>
                      <td className="p-4"><span className={`text-xs font-medium ${inv.status === 'PENDING' ? 'text-accent' : 'text-muted-foreground'}`}>{inv.status}</span></td>
                      <td className="p-4 flex gap-2 items-center">
                        {inv.status === 'PENDING' && (
                          <>
                            <button onClick={() => copyToClipboard(getInviteLink(inv.token), inv.id)} className="text-xs text-primary hover:underline flex items-center gap-1">
                              {copiedId === inv.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                              {t('copy_link')}
                            </button>
                            <button onClick={() => cancelInvite(inv.id)} className="text-xs text-destructive hover:underline">{t('cancel')}</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-border">
                {invitations.map(inv => (
                  <div key={inv.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-sm break-all min-w-0 flex-1">{inv.email}</p>
                      <span className={`text-xs font-medium shrink-0 ${inv.status === 'PENDING' ? 'text-accent' : 'text-muted-foreground'}`}>{inv.status}</span>
                    </div>
                    <div><span className="tag-pill bg-primary text-primary-foreground">{inv.role_to_assign}</span></div>
                    {inv.status === 'PENDING' && (
                      <div className="flex gap-3 items-center pt-1">
                        <button onClick={() => copyToClipboard(getInviteLink(inv.token), inv.id)} className="text-sm text-primary hover:underline flex items-center gap-1">
                          {copiedId === inv.id ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                          {t('copy_link')}
                        </button>
                        <button onClick={() => cancelInvite(inv.id)} className="text-sm text-destructive hover:underline">{t('cancel')}</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-card rounded-2xl border border-border p-12 text-center" style={{ boxShadow: 'var(--shadow-card)' }}>
              <Mail className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground text-sm mb-4">{t('empty_invitations')}</p>
              <Button onClick={() => setShowInviteModal(true)} className="bg-primary text-primary-foreground rounded-xl">
                <Plus className="h-4 w-4 mr-2" />{t('invite_user')}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Categories + Subcategories */}
      {activeTab === 'categories' && (
        <div>
          <div className="flex justify-end mb-4">
            <Button onClick={() => { setEditCatId(null); setCatNameEn(''); setCatNameEs(''); setCatColor('#D96C4A'); setCatSortOrder(50); setShowCatModal(true); }} className="bg-primary text-primary-foreground rounded-xl">
              <Plus className="h-4 w-4 mr-2" />{t('add_category')}
            </Button>
          </div>
          {categories.length > 0 ? (
            <div className="space-y-3">
              {categories.map(cat => {
                const catSubs = subcategories.filter(s => s.category_id === cat.id);
                const isExpanded = expandedCatId === cat.id;
                return (
                  <div key={cat.id} className="bg-card rounded-2xl border border-border overflow-hidden" style={{ boxShadow: 'var(--shadow-card)' }}>
                    <div className="p-4 flex items-start gap-3">
                      <div className="w-8 h-8 rounded-full border border-border shrink-0 mt-0.5" style={{ backgroundColor: cat.color_hex || '#D96C4A' }} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <p className="font-medium text-foreground">{lang === 'es' ? cat.name_es : cat.name_en}</p>
                          <p className="text-xs text-muted-foreground">{lang === 'es' ? cat.name_en : cat.name_es}</p>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">{lang === 'es' ? 'Orden' : 'Order'}: {cat.sort_order}</p>
                        <div className="flex flex-wrap gap-x-4 gap-y-2 mt-3">
                          <button onClick={() => openEditCat(cat)} className="text-sm text-primary hover:underline">{t('edit')}</button>
                          <button onClick={() => deleteCat(cat.id)} className="text-sm text-destructive hover:underline">{t('delete')}</button>
                          <button
                            onClick={() => setExpandedCatId(isExpanded ? null : cat.id)}
                            className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1"
                          >
                            {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                            {t('manage_subcategories')} ({catSubs.length})
                          </button>
                        </div>
                      </div>
                    </div>
                    {isExpanded && (
                      <div className="bg-muted/30 px-4 sm:px-6 py-4 border-t border-border">
                        <div className="flex items-center justify-between mb-3 gap-2">
                          <h4 className="text-sm font-semibold text-primary">{t('subcategories')}</h4>
                          <Button size="sm" onClick={() => openAddSub(cat.id)} className="bg-primary text-primary-foreground rounded-lg text-xs h-8 px-3">
                            <Plus className="h-3 w-3 mr-1" />{t('add_subcategory')}
                          </Button>
                        </div>
                        {catSubs.length === 0 ? (
                          <p className="text-xs text-muted-foreground italic">{t('empty_subcategories')}</p>
                        ) : (
                          <div className="divide-y divide-border/50 bg-card rounded-lg border border-border/50">
                            {catSubs.sort((a, b) => a.position - b.position).map(sub => (
                              <div key={sub.id} className="p-3 flex items-start justify-between gap-3 flex-wrap">
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-medium">{lang === 'es' ? sub.name_es : sub.name_en}</p>
                                  <p className="text-xs text-muted-foreground">{lang === 'es' ? sub.name_en : sub.name_es} · {t('position')}: {sub.position}</p>
                                </div>
                                <div className="flex gap-3 items-center shrink-0">
                                  <button onClick={() => openEditSub(sub)} className="text-sm text-primary hover:underline">{t('edit')}</button>
                                  <button onClick={() => confirmDeleteSub(sub.id)} className="text-sm text-destructive hover:underline">{t('delete')}</button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-card rounded-2xl border border-border p-12 text-center" style={{ boxShadow: 'var(--shadow-card)' }}>
              <Tag className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground text-sm mb-4">{t('empty_categories')}</p>
              <Button onClick={() => { setEditCatId(null); setCatNameEn(''); setCatNameEs(''); setCatColor('#D96C4A'); setCatSortOrder(50); setShowCatModal(true); }} className="bg-primary text-primary-foreground rounded-xl">
                <Plus className="h-4 w-4 mr-2" />{t('add_category')}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-foreground/60 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-heading text-lg font-semibold text-primary">{t('invite_user')}</h3>
              <button onClick={() => { setShowInviteModal(false); setLastInviteLink(''); setInviteEmail(''); }}><X className="h-5 w-5 text-muted-foreground" /></button>
            </div>

            {lastInviteLink ? (
              <div className="space-y-4">
                <div className="bg-primary/10 rounded-xl p-4 text-center">
                  <Link className="h-8 w-8 text-primary mx-auto mb-2" />
                  <p className="text-sm text-foreground mb-3">{t('invite_created')}</p>
                  <div className="bg-background rounded-lg p-3 text-xs text-muted-foreground break-all font-mono border border-border mb-3">
                    {lastInviteLink}
                  </div>
                  <Button onClick={() => copyToClipboard(lastInviteLink)} className="bg-primary text-primary-foreground rounded-xl">
                    <Copy className="h-4 w-4 mr-2" />{t('copy_link')}
                  </Button>
                </div>
                <Button variant="outline" onClick={() => { setLastInviteLink(''); setInviteEmail(''); }} className="w-full rounded-xl">
                  {t('invite_user')}
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-foreground mb-1 block">{t('email')}</label>
                  <input type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground mb-1 block">{t('role')}</label>
                  <select value={inviteRole} onChange={e => setInviteRole(e.target.value)} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm">
                    <option value="VIEWER">VIEWER</option>
                    <option value="RECIPE_OWNER">RECIPE_OWNER</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </div>
                <Button onClick={handleInvite} disabled={inviting || !inviteEmail.trim()} className="w-full bg-primary text-primary-foreground rounded-xl">
                  {inviting ? '...' : t('send_invite')}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Category Modal */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 bg-foreground/60 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-heading text-lg font-semibold text-primary">{editCatId ? t('edit_category') : t('new_category')}</h3>
              <button onClick={() => setShowCatModal(false)}><X className="h-5 w-5 text-muted-foreground" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-foreground mb-1 block">English *</label>
                <input type="text" value={catNameEn} onChange={e => setCatNameEn(e.target.value)} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1 block">Español *</label>
                <input type="text" value={catNameEs} onChange={e => setCatNameEs(e.target.value)} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-2 block">{t('color')}</label>
                <div className="flex items-center gap-3">
                  <input type="color" value={catColor} onChange={e => setCatColor(e.target.value)} className="w-12 h-10 rounded-lg border border-border cursor-pointer p-0.5" />
                  <input type="text" value={catColor} onChange={e => setCatColor(e.target.value)} className="flex-1 px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 font-mono" placeholder="#D96C4A" />
                  <div className="w-8 h-8 rounded-full border border-border flex-shrink-0" style={{ backgroundColor: catColor }} />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1 block">{lang === 'es' ? 'Orden de visualización' : 'Display order'}</label>
                <input type="number" value={catSortOrder} onChange={e => setCatSortOrder(parseInt(e.target.value) || 0)} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
                <p className="text-xs text-muted-foreground mt-1">{lang === 'es' ? 'Menor número = aparece primero' : 'Lower number = appears first'}</p>
              </div>
              <Button onClick={handleSaveCat} disabled={savingCat || !catNameEn.trim() || !catNameEs.trim()} className="w-full bg-primary text-primary-foreground rounded-xl">
                {savingCat ? '...' : t('save')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Subcategory Modal */}
      {showSubModal && (
        <div className="fixed inset-0 z-50 bg-foreground/60 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-heading text-lg font-semibold text-primary">{editSubId ? t('edit_subcategory') : t('new_subcategory')}</h3>
              <button onClick={() => setShowSubModal(false)}><X className="h-5 w-5 text-muted-foreground" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-foreground mb-1 block">English *</label>
                <input type="text" value={subNameEn} onChange={e => setSubNameEn(e.target.value)} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1 block">Español *</label>
                <input type="text" value={subNameEs} onChange={e => setSubNameEs(e.target.value)} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1 block">{t('position')}</label>
                <input type="number" value={subPosition} onChange={e => setSubPosition(parseInt(e.target.value) || 0)} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              {editSubId && (
                <div>
                  <label className="text-sm font-medium text-foreground mb-1 block">{t('categories')}</label>
                  <select value={subParentCatId} onChange={e => setSubParentCatId(e.target.value)} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm">
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>{lang === 'en' ? cat.name_en : cat.name_es}</option>
                    ))}
                  </select>
                </div>
              )}
              <Button onClick={handleSaveSub} disabled={savingSub || !subNameEn.trim() || !subNameEs.trim()} className="w-full bg-primary text-primary-foreground rounded-xl">
                {savingSub ? '...' : t('save')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Subcategory Confirmation */}
      {showDeleteSubConfirm && (
        <div className="fixed inset-0 z-50 bg-foreground/60 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <p className="text-foreground font-medium mb-4">
              {t('confirm_delete_subcategory', { count: String(subRecipeCount) })}
            </p>
            <div className="flex gap-3 justify-end">
              <Button variant="outline" onClick={() => setShowDeleteSubConfirm(null)}>{t('cancel')}</Button>
              <Button className="bg-destructive text-destructive-foreground" onClick={executeDeleteSub}>{t('delete')}</Button>
            </div>
          </div>
        </div>
      )}

      {/* Admin-generated reset link modal */}
      {resetLinkUser && (
        <div className="fixed inset-0 z-50 bg-foreground/60 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-lg font-semibold">{t('generate_reset_link')}</h3>
              <button onClick={() => setResetLinkUser(null)} className="text-muted-foreground hover:text-foreground">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-muted-foreground">{resetLinkUser.email}</p>
            <p className="text-xs text-muted-foreground">{t('reset_link_hint')}</p>
            <div className="bg-muted rounded-lg p-3 text-xs break-all font-mono max-h-40 overflow-auto">
              {resetLinkUser.link}
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(resetLinkUser.link);
                    setResetCopied(true);
                    toast({ title: t('link_copied') });
                  } catch { /* ignore */ }
                }}
              >
                {resetCopied ? <Check className="h-4 w-4 mr-1.5" /> : <Copy className="h-4 w-4 mr-1.5" />}
                {t('copy_link')}
              </Button>
              <Button onClick={() => setResetLinkUser(null)}>{t('close')}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
