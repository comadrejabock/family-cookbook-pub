import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Lock, User, Globe } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

export default function AcceptInvitePage() {
  const { t, lang } = useI18n();
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [status, setStatus] = useState<'loading' | 'valid' | 'invalid' | 'submitting' | 'done'>('loading');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [preferredLang, setPreferredLang] = useState<'en' | 'es'>('es');

  useEffect(() => {
    if (!token) {
      setStatus('invalid');
      setErrorMsg(lang === 'es' ? 'Token de invitación no encontrado.' : 'Invitation token not found.');
      return;
    }
    validateToken();
  }, [token]);

  const validateToken = async () => {
    // We can check the invitation from the client side since anon can't read invitations table
    // So we'll just try to accept and handle errors
    setStatus('valid');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setErrorMsg(lang === 'es' ? 'Las contraseñas no coinciden.' : 'Passwords do not match.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg(lang === 'es' ? 'La contraseña debe tener al menos 6 caracteres.' : 'Password must be at least 6 characters.');
      return;
    }
    setErrorMsg('');
    setStatus('submitting');

    const { data, error } = await supabase.functions.invoke('accept-invite', {
      body: { token, name, password, preferred_lang: preferredLang },
    });

    if (error || data?.error) {
      let msg = data?.error || 'Error';
      // Extract actual error from FunctionsHttpError response
      if (error && !data?.error) {
        try {
          const errorBody = await (error as any).context?.json();
          msg = errorBody?.error || error.message || 'Error';
        } catch {
          msg = error.message || 'Error';
        }
      }
      setErrorMsg(msg);
      setStatus('valid');
      return;
    }

    // Auto-login
    const email = data.email;
    const { error: loginErr } = await signIn(email, password);
    if (loginErr) {
      toast({ title: lang === 'es' ? 'Cuenta creada. Inicia sesión.' : 'Account created. Please sign in.' });
      navigate('/login', { replace: true });
    } else {
      toast({ title: lang === 'es' ? '¡Bienvenido!' : 'Welcome!' });
      navigate('/', { replace: true });
    }
  };

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground animate-pulse">Loading...</p>
      </div>
    );
  }

  if (status === 'invalid') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <h1 className="font-heading text-2xl font-bold text-destructive mb-4">
            {lang === 'es' ? 'Invitación inválida' : 'Invalid Invitation'}
          </h1>
          <p className="text-muted-foreground mb-6">{errorMsg}</p>
          <Button onClick={() => navigate('/login')} className="bg-primary text-primary-foreground rounded-xl">
            {t('sign_in')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="font-heading text-3xl font-bold text-primary mb-2">Recetario Familiar</h1>
          <p className="text-muted-foreground text-sm">
            {lang === 'es' ? 'Acepta tu invitación y crea tu cuenta' : 'Accept your invitation and create your account'}
          </p>
        </div>

        <div className="bg-card rounded-2xl border border-border p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
          <h2 className="font-heading text-xl font-semibold text-foreground mb-6 text-center">
            {t('create_account')}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <p className="text-sm text-destructive text-center bg-destructive/10 rounded-lg py-2">{errorMsg}</p>
            )}

            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">{t('name')} *</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  required
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">{t('password')} *</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  required
                  minLength={6}
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">
                {lang === 'es' ? 'Confirmar contraseña' : 'Confirm password'} *
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  required
                  minLength={6}
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">{t('language')}</label>
              <div className="relative">
                <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <select
                  value={preferredLang}
                  onChange={e => setPreferredLang(e.target.value as 'en' | 'es')}
                  className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="es">Español</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full bg-primary text-primary-foreground rounded-xl"
              disabled={status === 'submitting'}
            >
              {status === 'submitting' ? '...' : t('create_account')}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
