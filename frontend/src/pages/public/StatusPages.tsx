import { Link } from 'react-router-dom';
import { Compass, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

export function NotFoundPage() {
  const { t } = useTranslation(['public', 'common']);
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-ink-950 text-brand-300"><Compass className="size-8" aria-hidden /></span>
      <p className="mt-5 font-display text-7xl font-extrabold tracking-tight text-ink-950">404</p>
      <h1 className="mt-2 text-2xl font-bold">{t('status.notFoundTitle')}</h1>
      <p className="mt-2 text-slate-600">{t('status.notFoundText')}</p>
      <Link to="/" className={cn(buttonVariants(), 'mt-6')}>{t('common:buttons.backHome')}</Link>
    </div>
  );
}

export function UnauthorizedPage() {
  const { logout } = useAuth();
  const { t } = useTranslation(['public', 'common']);
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-ink-950 text-amber-400"><ShieldAlert className="size-8" aria-hidden /></span>
      <h1 className="mt-5 text-2xl font-bold">{t('status.forbiddenTitle')}</h1>
      <p className="mt-2 max-w-md text-slate-600">{t('status.forbiddenText')}</p>
      <div className="mt-6 flex gap-3">
        <Link to="/dashboard" className={buttonVariants()}>{t('common:buttons.myArea')}</Link>
        <Button variant="outline" onClick={logout}>{t('common:buttons.logout')}</Button>
      </div>
    </div>
  );
}
