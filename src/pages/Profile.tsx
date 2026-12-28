import { useState, useEffect } from 'react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { useReadingComfort, ComfortLevel } from '@/lib/readingComfort';
import { supabase } from '@/integrations/supabase/client';
import { User, Globe, Save, Lock, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';

export default function ProfilePage() {
  const { t, lang, setLang } = useI18n();
  const { profile, refreshProfile } = useAuth();
  const { comfort, setComfort } = useReadingComfort();
  const [name, setName] = useState('');
  const [preferredLang, setPreferredLang] = useState<'en' | 'es'>('es');
  const [saving, setSaving] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [comfortLevel, setComfortLevel] = useState<ComfortLevel>(comfort);

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setPreferredLang(profile.preferred_lang as 'en' | 'es');
      setComfortLevel((profile.reading_comfort as ComfortLevel) || 'normal');
    }
  }, [profile]);

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    const { error } = await supabase.from('profiles').update({
      name,
      preferred_lang: preferredLang,
      reading_comfort: comfortLevel,
    }).eq('id', profile.id);
    setSaving(false);
    if (error) {
      toast({ title: 'Error', variant: 'destructive' });
    } else {
      setLang(preferredLang);
      setComfort(comfortLevel);
      await refreshProfile();
      toast({ title: t('profile_updated') });
    }
  };

  const handlePasswordChange = async () => {
    if (!newPassword.trim()) return;
    setChangingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setChangingPassword(false);
    if (error) {
      toast({ title: error.message, variant: 'destructive' });
    } else {
      toast({ title: t('password_updated') });
      setNewPassword('');
    }
  };

  if (!profile) return null;

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-8">
        <User className="h-6 w-6 text-primary" />
        <h1 className="font-heading text-3xl font-bold text-primary">{t('profile')}</h1>
      </div>

      <div className="bg-card rounded-2xl border border-border p-6 space-y-6" style={{ boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center">
            <span className="text-primary-foreground text-xl font-heading font-bold">{profile.name.charAt(0).toUpperCase()}</span>
          </div>
          <div>
            <p className="font-heading font-semibold text-foreground">{profile.name}</p>
            <p className="text-sm text-muted-foreground">{profile.email}</p>
            <span className="tag-pill bg-primary text-primary-foreground mt-1 inline-block">{profile.role}</span>
          </div>
        </div>

        <div>
          <label className="text-sm font-medium text-foreground mb-1 block">{t('name')}</label>
          <input type="text" value={name} onChange={e => setName(e.target.value)} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>

        <div>
          <label className="text-sm font-medium text-foreground mb-1 flex items-center gap-2"><Globe className="h-4 w-4" />{t('language')}</label>
          <select value={preferredLang} onChange={e => setPreferredLang(e.target.value as 'en' | 'es')} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
            <option value="es">Español</option>
            <option value="en">English</option>
          </select>
        </div>

        <div>
          <label className="text-sm font-medium text-foreground mb-1 flex items-center gap-2"><Eye className="h-4 w-4" />{t('reading_comfort')}</label>
          <div className="flex gap-2 mt-1">
            {(['normal', 'large', 'xlarge'] as ComfortLevel[]).map(level => (
              <button
                key={level}
                onClick={() => setComfortLevel(level)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors border ${comfortLevel === level ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-foreground hover:bg-muted'}`}
              >
                {t(`comfort_${level}`)}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {lang === 'es' ? 'Ajusta el tamaño del texto para mayor comodidad de lectura.' : 'Adjust text size for reading comfort.'}
          </p>
        </div>

        <Button onClick={handleSave} disabled={saving} className="w-full bg-primary text-primary-foreground rounded-xl">
          <Save className="h-4 w-4 mr-2" />{saving ? '...' : t('save_changes')}
        </Button>

        <div className="border-t border-border pt-4">
          <label className="text-sm font-medium text-foreground mb-1 flex items-center gap-2"><Lock className="h-4 w-4" />{t('change_password')}</label>
          <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 mt-1" placeholder="••••••••" />
          <Button onClick={handlePasswordChange} disabled={changingPassword || !newPassword.trim()} variant="outline" className="w-full mt-3 rounded-xl">
            {changingPassword ? '...' : t('update_password')}
          </Button>
        </div>
      </div>
    </div>
  );
}
