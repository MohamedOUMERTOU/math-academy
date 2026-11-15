import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';
import { useTranslation } from 'react-i18next';

/** Σ mark + wordmark. {@code onDark}: white wordmark for navy surfaces (public header, sidebar, footer). */
export function Logo({ className, to = '/', onDark = false }: { className?: string; to?: string; onDark?: boolean }) {
  const { t } = useTranslation();
  return (
    <Link to={to} className={cn('flex items-center gap-2.5', className)} aria-label={t('app.home')}>
      <LogoMark />
      <span className={cn('font-display text-lg font-extrabold tracking-tight', onDark ? 'text-white' : 'text-ink-950')}>
        Math<span className={onDark ? 'text-brand-300' : 'text-brand-600'}>Academy</span>
      </span>
    </Link>
  );
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('grid size-9 place-items-center rounded-[10px] bg-brand-600 font-formula text-[22px] leading-none text-white', className)}>
      Σ
    </span>
  );
}
