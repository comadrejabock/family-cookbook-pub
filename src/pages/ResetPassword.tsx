import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Lock, ArrowLeft } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

export default function ResetPasswordPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasRecoverySession, setHasRecoverySession] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // Supabase delivers a recovery session via the URL hash. The client auto-parses it.
    // Listen for PASSWORD_RECOVERY event and also check current session.
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        setHasRecoverySession(true);
        setChecking(false);
      }
    });

    // Also check initial state (link may have already been processed).
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setHasRecoverySession(true);
      setChecking(false);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError(t('password_too_short'));
      return;
    }
    if (password !== confirm) {
      setError(t('passwords_dont_match'));
      return;
    }
    setLoading(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    toast({ title: t('password_updated') });
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="font-heading text-3xl font-bold text-primary mb-2">{t('app_name')}</h1>
        </div>

        <div className="bg-card rounded-2xl border border-border p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
          <h2 className="font-heading text-xl font-semibold text-foreground mb-6 text-center">
            {t('reset_password_title')}
          </h2>

          {checking ? (
            <p className="text-sm text-muted-foreground text-center">...</p>
          ) : !hasRecoverySession ? (
            <div className="space-y-4 text-center">
              <p className="text-sm text-destructive bg-destructive/10 rounded-lg py-3 px-4">
                {t('invalid_reset_link')}
              </p>
              <Link to="/forgot-password" className="inline-flex items-center gap-2 text-sm text-primary hover:underline">
                <ArrowLeft className="h-4 w-4" /> {t('forgot_password')}
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <p className="text-sm text-destructive text-center bg-destructive/10 rounded-lg py-2">{error}</p>
              )}
              <div>
                <label className="text-sm font-medium text-foreground mb-1 block">{t('new_password')}</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                    required
                    minLength={8}
                    autoFocus
                  />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1 block">{t('confirm_password')}</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="password"
                    value={confirm}
                    onChange={e => setConfirm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                    required
                    minLength={8}
                  />
                </div>
              </div>
              <Button type="submit" className="w-full bg-primary text-primary-foreground rounded-xl" disabled={loading}>
                {loading ? '...' : t('update_password')}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
