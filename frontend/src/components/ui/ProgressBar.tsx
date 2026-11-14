import { cn } from '@/lib/utils';
import { Progress } from './progress';

export function ProgressBar({ value, className, label }: { value: number; className?: string; label?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return <Progress value={pct} aria-label={label ?? 'Progression'} className={cn('w-full', className)} />;
}
