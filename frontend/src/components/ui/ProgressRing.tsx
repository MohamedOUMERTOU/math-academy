import { cn } from '@/lib/utils';

/**
 * Progress of a whole (a programme) as a ring; a bar is for a part (a chapter). Amber is reserved for progress.
 * {@code onDark}: track colour for navy surfaces.
 */
export function ProgressRing({ value, label, size = 88, onDark = false, className }: {
  value: number; label: string; size?: number; onDark?: boolean; className?: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const stroke = size / 8.8;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  return (
    <svg role="img" aria-label={label} width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={cn('shrink-0', className)}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={onDark ? 'stroke-ink-700' : 'stroke-brand-50'} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" className="stroke-amber-500"
        strokeDasharray={`${(circumference * pct) / 100} ${circumference}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" direction="ltr"
        className={cn('font-display font-extrabold', onDark ? 'fill-white' : 'fill-ink-950')} fontSize={size / 4.4}>{pct}%</text>
    </svg>
  );
}
