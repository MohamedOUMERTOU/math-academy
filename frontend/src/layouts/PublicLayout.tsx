import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, Mail, MapPin, Menu, Phone } from 'lucide-react';
import { Logo, LogoMark } from '@/components/Logo';
import { useAuth, homePathFor } from '@/auth/AuthContext';
import { cn } from '@/utils/cn';
import { Button, buttonVariants } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { useTranslation } from 'react-i18next';

const NAV = [
  { to: '/', label: 'nav.home', end: true },
  { to: '/niveaux', label: 'nav.levels', end: false },
  { to: '/curricula', label: 'nav.curricula', end: false },
  { to: '/about', label: 'nav.about', end: false },
  { to: '/contact', label: 'nav.contact', end: false },
] as const;

export function PublicLayout() {
  const { authenticated, primaryRole, login, register } = useAuth();
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:rounded-lg focus:bg-white focus:p-2">
        {t('app.skipToContent')}
      </a>
      <header className="sticky top-0 z-40 border-b border-ink-800 bg-ink-950 text-white">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo onDark />
          <nav className="hidden items-center gap-1 md:flex" aria-label={t('nav.main')}>
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  cn('rounded-lg px-3 py-2.5 text-[15px] font-medium transition', isActive ? 'bg-ink-800 font-semibold text-white' : 'text-brand-200 hover:text-white')
                }
              >
                {t(n.label)}
              </NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            <LanguageSwitcher className="text-brand-100 hover:bg-ink-800 hover:text-white" />
            {authenticated ? (
              <Link to={homePathFor(primaryRole)} className={buttonVariants()}>
                <LayoutDashboard className="size-4" /> {t('buttons.myArea')}
              </Link>
            ) : (
              <>
                <Button variant="ghost" className="text-white hover:bg-ink-800 hover:text-white" onClick={() => login()}>{t('buttons.login')}</Button>
                <Button onClick={register}>{t('buttons.register')}</Button>
              </>
            )}
          </div>
          <div className="flex items-center gap-1 md:hidden">
            <LanguageSwitcher compact className="text-brand-100 hover:bg-ink-800 hover:text-white" />
            <Button variant="ghost" className="size-11 p-0 text-brand-100 hover:bg-ink-800 hover:text-white" onClick={() => setOpen(true)} aria-label={t('buttons.openMenu')} aria-expanded={open}>
              <Menu className="size-6" />
            </Button>
          </div>
        </div>
      </header>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="end" className="p-4 pt-16 md:hidden" aria-describedby={undefined}>
          <SheetTitle className="sr-only">{t('nav.menu')}</SheetTitle>
          <nav className="flex flex-col gap-1" aria-label={t('nav.mobile')}>
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)}
                className={({ isActive }) => cn('rounded-lg px-3 py-3 font-medium', isActive ? 'bg-brand-50 font-semibold text-brand-800' : 'text-slate-700 hover:bg-slate-50')}>
                {t(n.label)}
              </NavLink>
            ))}
          </nav>
          <div className="mt-4 grid gap-2">
            {authenticated ? (
              <Link to={homePathFor(primaryRole)} className={buttonVariants()} onClick={() => setOpen(false)}>{t('buttons.myArea')}</Link>
            ) : (
              <>
                <Button variant="outline" onClick={() => login()}>{t('buttons.login')}</Button>
                <Button onClick={register}>{t('buttons.register')}</Button>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <main id="main" className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-ink-950 text-brand-200">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <LogoMark />
              <span className="font-display text-lg font-extrabold text-white">{t('app.name')}</span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed">{t('footer.tagline')}</p>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">{t('footer.explore')}</h2>
            <ul className="mt-4 space-y-2 text-sm">
              <li><Link className="hover:text-white" to="/niveaux">{t('footer.levelsAndStreams')}</Link></li>
              <li><Link className="hover:text-white" to="/curricula">{t('nav.curricula')}</Link></li>
              <li><Link className="hover:text-white" to="/about">{t('nav.about')}</Link></li>
              <li><Link className="hover:text-white" to="/contact">{t('footer.contactUs')}</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">{t('footer.contact')}</h2>
            <ul className="mt-4 space-y-2 text-sm">
              <li className="flex items-center gap-2"><MapPin className="size-4" aria-hidden /> {t('footer.city')}</li>
              <li className="flex items-center gap-2"><Mail className="size-4" aria-hidden /> contact@mathacademy.local</li>
              <li className="flex items-center gap-2"><Phone className="size-4" aria-hidden /> <span dir="ltr">+212 5 37 00 00 00</span></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-ink-800 py-6 text-center text-xs text-brand-200">
          {t('footer.rights', { year: new Date().getFullYear() })}
        </div>
      </footer>
    </div>
  );
}
