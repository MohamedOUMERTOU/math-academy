import { cn } from '@/lib/utils';
import { Progress } from './progress';
import { useTranslation } from 'react-i18next';

export function ProgressBar({ value, className, label }: { value: number; className?: string; label?: string }) {
  const { t } = useTranslation();
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return <Progress value={pct} aria-label={label ?? t('progress.label')} className={cn('w-full', className)} />;
}
