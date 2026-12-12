import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle, CircleDashed, ClipboardCheck, Lock, PlayCircle, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ChapterNode, ChapterResult, LearningCurriculum, LessonNode, SemesterNode } from '@/types';
import { formatDuration, levelLabel, streamLabel } from '@/utils/format';
import { cn } from '@/utils/cn';

type SemesterStatus = 'done' | 'current' | 'upcoming';

const lessonsOf = (ch: ChapterNode): LessonNode[] => ch.courses.flatMap((co) => co.lessons);
const chaptersOf = (s: SemesterNode): ChapterNode[] => s.modules.flatMap((m) => m.chapters);

function semesterStatus(s: SemesterNode, nextLessonId: number | null): SemesterStatus {
  const lessons = chaptersOf(s).flatMap(lessonsOf).filter((l) => l.available);
  if (lessons.length > 0 && lessons.every((l) => l.completed)) return 'done';
  if (lessons.some((l) => l.id === nextLessonId || l.state === 'IN_PROGRESS' || l.completed)) return 'current';
  return 'upcoming';
}

/**
 * The student's programme as a road map: a header to pick up where they left off, then each semester as a path of
 * chapters ending with its contrôles. Wide screens show both semesters side by side; phones show one at a time.
 */
export function ParcoursView({ data, curriculumId }: { data: LearningCurriculum; curriculumId: number }) {
  const { t } = useTranslation(['student', 'common']);
  const { outline, nextLessonId } = data;
  const c = outline.curriculum;
  const semesters = outline.semesters;
  const nextLesson = semesters.flatMap(chaptersOf).flatMap(lessonsOf).find((l) => l.id === nextLessonId) ?? null;
  const results = new Map(data.chapterResults.map((r) => [r.chapterId, r]));
  const [selected, setSelected] = useState<number>(() =>
    semesters.find((s) => chaptersOf(s).some((ch) => lessonsOf(ch).some((l) => l.id === nextLessonId)))?.id ?? semesters[0]?.id ?? 0);
  const finished = data.totalLessons > 0 && data.completedLessons >= data.totalLessons;

  return (
    <div className="space-y-6">
      {/* header: who, where, and the one action that matters */}
      <section className="rounded-3xl bg-brand-950 p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-end gap-6">
          <div className="min-w-0 flex-[999_1_28rem] space-y-3">
            <p className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-brand-900 px-3 py-1 text-brand-100">{levelLabel(c.level)}</span>
              {c.stream && <span className="rounded-full bg-brand-900 px-3 py-1 text-brand-100">{streamLabel(c.stream)}</span>}
            </p>
            <h1 dir="auto" className="font-display text-2xl leading-tight font-extrabold text-white sm:text-3xl rtl:text-right">{c.title}</h1>
            {data.teacher && <p className="text-sm text-brand-200">{t('learn.teacher', { name: data.teacher.fullName })}</p>}
          </div>
          <div className="min-w-0 flex-[1_1_18rem] space-y-3">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-brand-100">{t('learn.lessonsMastered', { done: data.completedLessons, total: data.totalLessons })}</span>
              <span className="font-display text-xl font-extrabold">{data.progressPercent}&nbsp;%</span>
            </div>
            <div className="h-2.5 rounded-full bg-brand-900" role="progressbar" aria-label={t('learn.progress')}
              aria-valuenow={data.progressPercent} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-2.5 rounded-full bg-brand-300 transition-[width] duration-500" style={{ width: `${data.progressPercent}%` }} />
            </div>
            {nextLesson ? (
              <Link to={`/student/lessons/${nextLesson.id}`}
                className="flex min-h-12 items-center gap-3 rounded-2xl bg-white px-4 py-3 text-brand-950 shadow-sm transition hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                <PlayCircle className="size-6 shrink-0 text-brand-600" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-bold tracking-wider text-brand-600 uppercase">
                    {data.completedLessons === 0 ? t('common:buttons.start') : t('common:buttons.continue')}
                  </span>
                  <span dir="auto" className="block truncate font-semibold rtl:text-right">{nextLesson.title}</span>
                </span>
                <ArrowRight className="size-5 shrink-0 text-brand-600 rtl:-scale-x-100" aria-hidden />
              </Link>
            ) : finished && (
              <p className="flex items-center gap-2 rounded-2xl bg-emerald-500/15 px-4 py-3 font-semibold text-emerald-200">
                <Trophy className="size-5" aria-hidden /> {t('learn.allDone')}
              </p>
            )}
          </div>
        </div>
      </section>

      <p className="text-sm text-slate-500">{t('learn.rule')}</p>

      {/* phones: one semester at a time */}
      {semesters.length > 1 && (
        <div role="tablist" aria-label={t('learn.semesters')} className="flex gap-1 rounded-2xl border border-slate-200 bg-white p-1 lg:hidden">
          {semesters.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={selected === s.id} onClick={() => setSelected(s.id)}
              className={cn('min-h-11 flex-1 rounded-xl text-sm font-semibold transition',
                selected === s.id ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50')}>
              {t('common:outline.semester', { number: s.number })}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {semesters.map((s) => (
          <SemesterPath key={s.id} semester={s} nextLessonId={nextLessonId} results={results}
            controlsLink={`/student/curricula/${curriculumId}/semesters/${s.id}/controls`}
            className={cn(selected !== s.id && 'hidden lg:block')} />
        ))}
      </div>
    </div>
  );
}

function SemesterPath({ semester: s, nextLessonId, results, controlsLink, className }: {
  semester: SemesterNode;
  nextLessonId: number | null;
  results: Map<number, ChapterResult>;
  controlsLink: string;
  className?: string;
}) {
  const { t } = useTranslation(['student', 'common']);
  const status = semesterStatus(s, nextLessonId);
  let index = 0;
  return (
    <section aria-labelledby={`sem-${s.id}`} className={cn('min-w-0 rounded-3xl bg-slate-100/70 p-4 sm:p-6', className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id={`sem-${s.id}`} className="font-display text-xl font-extrabold text-ink-950">{t('common:outline.semester', { number: s.number })}</h2>
        <span className={cn('rounded-full px-3 py-1 text-xs font-bold',
          status === 'done' ? 'bg-emerald-100 text-emerald-800' : status === 'current' ? 'bg-brand-100 text-brand-800' : 'bg-slate-200 text-slate-700')}>
          {t(`learn.semesterStatus.${status}`)}
        </span>
      </div>

      {s.modules.length === 0 && <p className="text-sm text-slate-500">{t('common:outline.noModules')}</p>}
      {s.modules.map((m) => (
        <div key={m.id} className="mb-5">
          <p dir="auto" className="mb-3 text-xs font-bold tracking-wider text-brand-700 uppercase rtl:text-right">{m.title}</p>
          {m.chapters.length === 0 ? <p className="text-sm text-slate-500">{t('common:outline.noChapters')}</p> : (
            <ol className={cn('ms-4 space-y-4 border-s-2 ps-7', status === 'upcoming' ? 'border-dashed border-slate-300' : 'border-brand-200')}>
              {m.chapters.map((ch) => (
                <ChapterStep key={ch.id} chapter={ch} number={++index} nextLessonId={nextLessonId} result={results.get(ch.id)} />
              ))}
            </ol>
          )}
        </div>
      ))}

      <ControlsStep semester={s} link={controlsLink} />
    </section>
  );
}

function ChapterStep({ chapter: ch, number, nextLessonId, result }: {
  chapter: ChapterNode;
  number: number;
  nextLessonId: number | null;
  result?: ChapterResult;
}) {
  const { t } = useTranslation(['student', 'common']);
  const lessons = lessonsOf(ch);
  const available = lessons.filter((l) => l.available);
  const mastered = available.filter((l) => l.completed).length;
  const done = available.length > 0 && mastered === available.length;
  const current = lessons.some((l) => l.id === nextLessonId);
  const pct = available.length ? Math.round((mastered * 100) / available.length) : 0;
  return (
    <li className="relative min-w-0">
      <span aria-hidden className={cn('absolute -start-[2.85rem] top-4 grid size-8 place-items-center rounded-full text-sm font-extrabold ring-4 ring-slate-100',
        done ? 'bg-emerald-500 text-white' : current ? 'bg-brand-600 text-white' : 'border-2 border-slate-300 bg-white text-slate-500')}>
        {done ? <CheckCircle2 className="size-4" /> : number}
      </span>
      <article className={cn('rounded-2xl border bg-white p-4 shadow-xs', current ? 'border-brand-300' : 'border-slate-200')}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h3 dir="auto" className="font-semibold text-ink-950 rtl:text-right">
              <Link to={`/student/chapters/${ch.id}`} className="hover:text-brand-700">{ch.title}</Link>
            </h3>
            {available.length > 0 && (
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 rounded-full bg-slate-100">
                  <div className={cn('h-1.5 rounded-full', done ? 'bg-emerald-500' : 'bg-brand-600')} style={{ width: `${pct}%` }} />
                </div>
                <span className="text-xs text-slate-500 tabular-nums">{mastered}/{available.length}</span>
              </div>
            )}
          </div>
        </div>

        {ch.courses.map((co) => (
          <div key={co.id} className="mt-3">
            <p dir="auto" className="mb-1 text-[11px] font-bold tracking-wide text-slate-500 uppercase rtl:text-right">{co.title}</p>
            <ul className="space-y-1">
              {co.lessons.map((l) => <LessonLine key={l.id} lesson={l} next={l.id === nextLessonId} />)}
            </ul>
          </div>
        ))}
        {lessons.length === 0 && <p className="mt-3 text-sm text-slate-400">{t('common:outline.noLessons')}</p>}

        {(ch.quizzes > 0 || ch.exercises > 0 || ch.series > 0) && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600">
            {ch.quizzes > 0 && <Score label={t('learn.quizzesPassed', { passed: result?.quizzesPassed ?? 0, total: ch.quizzes })}
              ok={(result?.quizzesPassed ?? 0) >= ch.quizzes} />}
            {ch.exercises > 0 && <Score label={t('learn.exercisesPassed', { passed: result?.exercisesPassed ?? 0, total: ch.exercises })}
              ok={(result?.exercisesPassed ?? 0) >= ch.exercises} />}
            {ch.series > 0 && <span>{t('common:count.series', { count: ch.series })}</span>}
            <Link to={`/student/chapters/${ch.id}`} className="ms-auto font-semibold text-brand-700 hover:underline">
              {t('learn.openChapter')} <span aria-hidden className="inline-block rtl:-scale-x-100">→</span>
            </Link>
          </div>
        )}
      </article>
    </li>
  );
}

function Score({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1 font-medium', ok ? 'text-emerald-700' : 'text-slate-600')}>
      {ok && <CheckCircle2 className="size-3.5" aria-hidden />}{label}
    </span>
  );
}

function LessonLine({ lesson: l, next }: { lesson: LessonNode; next: boolean }) {
  const { t } = useTranslation(['student', 'common']);
  const icon = l.state === 'MASTERED' ? <CheckCircle2 className="size-4 shrink-0 text-emerald-500" aria-label={t('common:lessonState.MASTERED')} />
    : l.state === 'IN_PROGRESS' ? <CircleDashed className="size-4 shrink-0 text-amber-500" aria-label={t('common:lessonState.IN_PROGRESS')} />
      : l.available ? <Circle className="size-4 shrink-0 text-slate-300" aria-hidden />
        : <Lock className="size-4 shrink-0 text-slate-300" aria-label={t('common:outline.unavailable')} />;
  const body = (
    <>
      {icon}
      <span dir="auto" className="min-w-0 flex-1 truncate rtl:text-right">{l.title}</span>
      {next && <span className="hidden shrink-0 rounded-full sm:inline bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">{t('learn.next')}</span>}
      <span className="shrink-0 text-xs text-slate-400">{l.available ? formatDuration(l.estimatedMinutes) : t('common:outline.soon')}</span>
    </>
  );
  return (
    <li>
      {l.available ? (
        <Link to={`/student/lessons/${l.id}`} className={cn('flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition',
          next ? 'bg-brand-50 font-semibold text-brand-900' : 'hover:bg-slate-50')}>{body}</Link>
      ) : <div className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm text-slate-400">{body}</div>}
    </li>
  );
}

function ControlsStep({ semester: s, link }: { semester: SemesterNode; link: string }) {
  const { t } = useTranslation(['student', 'common']);
  const body = (
    <>
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700"><ClipboardCheck className="size-5" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink-950">{t('learn.controlsOf', { number: s.number })}</span>
        <span className="block text-xs text-slate-500">{s.controls > 0 ? t('common:count.controls', { count: s.controls }) : t('common:outline.noControls')}</span>
      </span>
      {s.controls > 0 && <ArrowRight className="size-4 shrink-0 text-violet-600 rtl:-scale-x-100" aria-hidden />}
    </>
  );
  return s.controls > 0 ? (
    <Link to={link} className="flex min-h-14 items-center gap-3 rounded-2xl border border-violet-200 bg-white px-4 py-3 transition hover:border-violet-300">{body}</Link>
  ) : (
    <div className="flex items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white/60 px-4 py-3">{body}</div>
  );
}
