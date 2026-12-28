import { Link, useLocation } from 'react-router-dom';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/lib/auth';
import { Menu, X, Heart, BookOpen, ChefHat, Shield, User, Plus, LogOut } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';

export default function Navbar() {
  const { t, lang, setLang } = useI18n();
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const canSeeBooks = !!profile?.active;

  const navLinks = [
    { to: '/', label: t('recipes'), icon: ChefHat },
    { to: '/favorites', label: t('favorites'), icon: Heart },
    ...(canSeeBooks ? [{ to: '/books', label: t('my_books'), icon: BookOpen }] : []),
  ];

  const isActive = (path: string) => location.pathname === path;
  const canAdd = profile && (profile.role === 'ADMIN' || profile.role === 'RECIPE_OWNER');
  const isAdmin = profile && profile.role === 'ADMIN';

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <nav className="sticky top-0 z-40 bg-background border-b border-border no-print">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="font-heading text-xl font-bold text-primary tracking-tight">{lang === 'es' ? 'Recetario' : 'Recipe Book'}</Link>

        <div className="hidden md:flex items-center gap-8">
          {navLinks.map(link => (
            <Link key={link.to} to={link.to} className={`text-sm font-medium transition-colors pb-1 ${isActive(link.to) ? 'text-primary border-b-2 border-primary' : 'text-muted-foreground hover:text-foreground'}`}>{link.label}</Link>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-3">
          {canAdd && (
            <Link to="/recipes/new">
              <Button size="sm" className="bg-accent text-accent-foreground hover:bg-accent/90 rounded-full"><Plus className="h-4 w-4 mr-1" />{t('add_recipe')}</Button>
            </Link>
          )}
          <button onClick={() => setLang(lang === 'es' ? 'en' : 'es')} className="text-xs font-semibold px-2 py-1 rounded border border-border text-muted-foreground hover:text-foreground transition-colors">{lang === 'es' ? 'EN' : 'ES'}</button>
          {isAdmin && (
            <Link to="/admin"><Button variant="ghost" size="icon" className="text-muted-foreground"><Shield className="h-4 w-4" /></Button></Link>
          )}
          <Link to="/profile"><Button variant="ghost" size="icon" className="text-muted-foreground"><User className="h-5 w-5" /></Button></Link>
          <button onClick={handleSignOut} className="text-muted-foreground hover:text-foreground"><LogOut className="h-4 w-4" /></button>
        </div>

        <button className="md:hidden text-foreground" onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {menuOpen && (
        <div className="md:hidden bg-background border-b border-border px-4 pb-4 space-y-3">
          {canAdd && (
            <Link to="/recipes/new" onClick={() => setMenuOpen(false)} className="flex items-center gap-3 py-2 text-sm font-medium text-accent">
              <Plus className="h-4 w-4" />{t('add_recipe')}
            </Link>
          )}
          {navLinks.map(link => (
            <Link key={link.to} to={link.to} onClick={() => setMenuOpen(false)} className={`flex items-center gap-3 py-2 text-sm font-medium ${isActive(link.to) ? 'text-primary' : 'text-muted-foreground'}`}>
              <link.icon className="h-4 w-4" />{link.label}
            </Link>
          ))}
          <div className="flex items-center gap-3 pt-2 border-t border-border">
            <button onClick={() => setLang(lang === 'es' ? 'en' : 'es')} className="text-xs font-semibold px-2 py-1 rounded border border-border text-muted-foreground">{lang === 'es' ? 'EN' : 'ES'}</button>
            {isAdmin && <Link to="/admin" onClick={() => setMenuOpen(false)} className="text-sm text-muted-foreground">{t('admin')}</Link>}
            <Link to="/profile" onClick={() => setMenuOpen(false)} className="text-sm text-muted-foreground">{t('profile')}</Link>
            <button onClick={handleSignOut} className="text-sm text-muted-foreground">{t('sign_out')}</button>
          </div>
        </div>
      )}
    </nav>
  );
}
