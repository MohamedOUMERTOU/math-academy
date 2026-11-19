import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Lavender page header of the public site (levels, contact, about). {@code overlap}: room for a card pulled up over it. */
export function PublicHero({ eyebrow, title, intro, overlap = false, center = false, children }: {
  eyebrow?: string; title: string; intro?: string; overlap?: boolean; center?: boolean; children?: ReactNode;
}) {
  return (
    <section className="ink-band text-ink-950">
      <div className={cn('mx-auto max-w-7xl px-4 pt-10 sm:px-6', overlap ? 'pb-20' : 'pb-12', center && 'text-center')}>
        {eyebrow && <p className="text-sm font-bold tracking-wider text-brand-700 uppercase">{eyebrow}</p>}
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-950 sm:text-[2.75rem]">{title}</h1>
        {intro && <p className={cn('mt-3 max-w-2xl text-lg leading-relaxed text-slate-600', center && 'mx-auto')}>{intro}</p>}
        {children}
      </div>
    </section>
  );
}
