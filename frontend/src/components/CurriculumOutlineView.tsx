import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, CircleDashed, Lock } from 'lucide-react';
import type { CategoryNode } from '@/types';
import { formatDuration } from '@/utils/format';
import { cn } from '@/utils/cn';
import { useTranslation } from 'react-i18next';

/**
 * Read-only curriculum tree. With {@code lessonLink}, available lessons become links (students);
 * {@code state} shows each lesson's progress: mastered, in progress or not started.
 */
export function CurriculumOutlineView({ categories, lessonLink, activeLessonId }: {
  categories: CategoryNode[];
  lessonLink?: (lessonId: number) => string;
  activeLessonId?: number;
}) {
  const { t } = useTranslation();
  if (categories.length === 0) return <p className="text-sm text-slate-500">{t('outline.preparing')}</p>;
  return (
    <div className="space-y-6">
      {categories.map((ca) => (
        <section key={ca.id}>
          <h3 className="text-sm font-bold tracking-wide text-brand-700 uppercase"><bdi>{ca.name}</bdi></h3>
          <div className="mt-3 space-y-3">
            {ca.chapters.map((ch) => (
              <div key={ch.id} className="rounded-2xl border border-slate-200 bg-white">
                <p className="border-b border-slate-100 px-4 py-3 font-semibold"><bdi>{ch.title}</bdi></p>
                <ul className="divide-y divide-slate-100">
                  {ch.lessons.map((l) => {
                    const icon = l.state === 'MASTERED' ? <CheckCircle2 className="size-4 text-emerald-500" aria-label={t('lessonState.MASTERED')} />
                      : l.state === 'IN_PROGRESS' ? <CircleDashed className="size-4 text-amber-500" aria-label={t('lessonState.IN_PROGRESS')} />
                      : l.available ? <Circle className="size-4 text-slate-300" aria-hidden />
                        : <Lock className="size-4 text-slate-300" aria-label={t('outline.unavailable')} />;
                    const body = (
                      <>
                        {icon}
                        <span dir="auto" className="min-w-0 flex-1 truncate rtl:text-right">{l.title}</span>
                        <span className="shrink-0 text-xs text-slate-400">
                          {l.available ? formatDuration(l.estimatedMinutes) : t('outline.soon')}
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
                  {ch.lessons.length === 0 && <li className="px-4 py-2.5 text-sm text-slate-400">{t('outline.noLessons')}</li>}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
