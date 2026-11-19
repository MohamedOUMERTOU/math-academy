import { Link } from 'react-router-dom';
import { CheckCircle2, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface TodoItem { to: string; icon: LucideIcon; tone: string; title: string; sub: string }

/** Lavender welcome band at the top of the teacher and admin dashboards. */
export function DashboardBand({ title, description }: { title: string; description: string }) {
  const { displayName } = useAuth();
  return (
    <section className="ink-band overflow-hidden rounded-[22px] p-6 text-ink-950 sm:p-8">
      {displayName && <p className="text-sm font-bold tracking-wider text-brand-700 uppercase"><bdi>{displayName}</bdi></p>}
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-ink-950 sm:text-[2.125rem]">{title}</h1>
      <p className="mt-2 max-w-2xl leading-relaxed text-slate-600">{description}</p>
    </section>
  );
}

/** What needs attention, as one card of links; a calm line when nothing is waiting. */
export function TodoList({ title, empty, items }: {
  title: string; empty: string;
  items: TodoItem[];
}) {
  return (
    <section className={cn(cardClasses, 'p-5 sm:p-6')}>
      <h2 className="text-lg font-bold">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-slate-600"><CheckCircle2 className="size-4 text-emerald-600" aria-hidden /> {empty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100">
          {items.map((item) => (
            <li key={item.to}>
              <Link to={item.to} className="-mx-2 flex items-center gap-4 rounded-xl px-2 py-3 hover:bg-slate-50">
                <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', item.tone)}><item.icon className="size-5" aria-hidden /></span>
                <span className="min-w-0">
                  <span className="block font-semibold text-ink-950">{item.title}</span>
                  <span className="block text-sm text-slate-600">{item.sub}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
