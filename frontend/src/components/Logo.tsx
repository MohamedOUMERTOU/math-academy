import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';
import { useTranslation } from 'react-i18next';

export function Logo({ className, to = '/' }: { className?: string; to?: string }) {
  const { t } = useTranslation();
  return (
    <Link to={to} className={cn('flex items-center gap-2.5', className)} aria-label={t('app.home')}>
      <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-violet-600 font-serif text-xl font-bold text-white shadow-sm shadow-brand-600/30">
        ∑
      </span>
      <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
        Math<span className="text-brand-600">Academy</span>
      </span>
    </Link>
  );
}
