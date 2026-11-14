import { Link } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import type { MathLevel } from '@/types';
import { LEVEL_LABELS, LEVEL_STREAMS, STREAM_LABELS } from '@/utils/format';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const SHOWN: MathLevel[] = ['PRIMARY', 'MIDDLE_SCHOOL', 'COMMON_CORE', 'FIRST_BAC', 'SECOND_BAC', 'UNIVERSITY'];

/** Levels of the Moroccan system with their streams, each linking to the filtered catalog. */
export function LevelGrid() {
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {SHOWN.map((level) => (
        <section key={level} className={cn(cardClasses, 'flex flex-col p-6')}>
          <Link to={`/curricula?level=${level}`} className="group flex items-center gap-3">
            <span className="rounded-xl bg-brand-50 p-2.5 text-brand-600"><GraduationCap className="size-5" aria-hidden /></span>
            <h3 className="text-lg font-bold group-hover:text-brand-700">{LEVEL_LABELS[level]}</h3>
          </Link>
          {LEVEL_STREAMS[level].length > 0 ? (
            <ul className="mt-4 flex flex-wrap gap-2">
              {LEVEL_STREAMS[level].map((stream) => (
                <li key={stream}>
                  <Link
                    to={`/curricula?level=${level}&stream=${stream}`}
                    className="inline-block rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                  >
                    {STREAM_LABELS[stream]}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate-500">Programme commun à tous les élèves.</p>
          )}
        </section>
      ))}
    </div>
  );
}
