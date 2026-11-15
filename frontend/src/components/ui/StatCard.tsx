import type { LucideIcon } from 'lucide-react';
import { cn } from '@/utils/cn';
import { Card } from '@/components/ui/card';

const ACCENTS = {
  blue: 'bg-brand-50 text-brand-600',
  violet: 'bg-ink-950 text-brand-200',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
} as const;

export function StatCard({ icon: Icon, label, value, hint, accent = 'blue' }: {
  icon: LucideIcon;
  label: string;
  value: number | string;
  hint?: string;
  accent?: keyof typeof ACCENTS;
}) {
  return (
    <Card className="flex items-start gap-4 p-5">
      <div className={cn('rounded-xl p-2.5', ACCENTS[accent])}>
        <Icon className="size-5" aria-hidden />
      </div>
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{label}</p>
        <p className="font-display text-[1.75rem] leading-tight font-extrabold text-slate-900">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      </div>
    </Card>
  );
}
