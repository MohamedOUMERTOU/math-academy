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
      <Compass className="size-12 text-brand-500" aria-hidden />
      <p className="mt-4 font-display text-6xl font-extrabold text-slate-900">404</p>
      <h1 className="mt-2 text-xl font-bold">{t('status.notFoundTitle')}</h1>
      <p className="mt-2 text-slate-500">{t('status.notFoundText')}</p>
      <Link to="/" className={cn(buttonVariants(), 'mt-6')}>{t('common:buttons.backHome')}</Link>
    </div>
  );
}

export function UnauthorizedPage() {
  const { logout } = useAuth();
  const { t } = useTranslation(['public', 'common']);
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <ShieldAlert className="size-12 text-amber-500" aria-hidden />
      <h1 className="mt-4 text-2xl font-bold">{t('status.forbiddenTitle')}</h1>
      <p className="mt-2 max-w-md text-slate-500">{t('status.forbiddenText')}</p>
      <div className="mt-6 flex gap-3">
        <Link to="/dashboard" className={buttonVariants()}>{t('common:buttons.myArea')}</Link>
        <Button variant="outline" onClick={logout}>{t('common:buttons.logout')}</Button>
      </div>
    </div>
  );
}
