import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, Lock } from 'lucide-react';
import type { CategoryNode } from '@/types';
import { formatDuration } from '@/utils/format';
import { cn } from '@/utils/cn';

/**
 * Read-only curriculum tree. With {@code lessonLink}, available lessons become links (students);
 * {@code completed} flags show progress.
 */
export function CurriculumOutlineView({ categories, lessonLink, activeLessonId }: {
  categories: CategoryNode[];
  lessonLink?: (lessonId: number) => string;
  activeLessonId?: number;
}) {
  if (categories.length === 0) return <p className="text-sm text-slate-500">Le programme est en cours de préparation.</p>;
  return (
    <div className="space-y-6">
      {categories.map((ca) => (
        <section key={ca.id}>
          <h3 className="text-sm font-bold tracking-wide text-brand-700 uppercase">{ca.name}</h3>
          <div className="mt-3 space-y-3">
            {ca.chapters.map((ch) => (
              <div key={ch.id} className="rounded-2xl border border-slate-200 bg-white">
                <p className="border-b border-slate-100 px-4 py-3 font-semibold">{ch.title}</p>
                <ul className="divide-y divide-slate-100">
                  {ch.lessons.map((l) => {
                    const icon = l.completed ? <CheckCircle2 className="size-4 text-emerald-500" aria-label="Terminée" />
                      : l.available ? <Circle className="size-4 text-slate-300" aria-hidden />
                        : <Lock className="size-4 text-slate-300" aria-label="Pas encore disponible" />;
                    const body = (
                      <>
                        {icon}
                        <span className="min-w-0 flex-1 truncate">{l.title}</span>
                        <span className="shrink-0 text-xs text-slate-400">
                          {l.available ? formatDuration(l.estimatedMinutes) : 'Bientôt'}
                        </span>
                      </>
                    );
                    return (
                      <li key={l.id}>
                        {lessonLink && l.available ? (
                          <Link to={lessonLink(l.id)} className={cn('flex items-center gap-3 px-4 py-2.5 text-sm transition hover:bg-brand-50/60',
                            activeLessonId === l.id && 'bg-brand-50 font-semibold text-brand-700')}>
                            {body}
                          </Link>
                        ) : (
                          <div className={cn('flex items-center gap-3 px-4 py-2.5 text-sm', !l.available && 'text-slate-400')}>{body}</div>
                        )}
                      </li>
                    );
                  })}
                  {ch.lessons.length === 0 && <li className="px-4 py-2.5 text-sm text-slate-400">Aucune leçon pour le moment.</li>}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
