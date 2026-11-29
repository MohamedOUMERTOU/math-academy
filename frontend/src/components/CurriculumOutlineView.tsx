import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronRight, Plus, Circle, CircleDashed, ClipboardCheck, Dumbbell, FileText, Lightbulb, Lock, Timer } from 'lucide-react';
import type { ChapterNode, CourseNode, LessonNode, SemesterNode } from '@/types';
import { formatDuration } from '@/utils/format';
import { cn } from '@/utils/cn';
import { useTranslation } from 'react-i18next';

/**
 * Read-only programme tree: each semester shows its modules (chapters → courses → lessons) and its contrôles.
 * With {@code lessonLink}, available lessons become links; {@code chapterLink} links each chapter to its page (quizzes,
 * series, tips); {@code controlsLink} links the contrôles of a semester. {@code state} shows each lesson's progress.
 */
export function CurriculumOutlineView({ semesters, lessonLink, chapterLink, controlsLink, addControlLink, activeLessonId, compact = false }: {
  semesters: SemesterNode[];
  lessonLink?: (lessonId: number) => string;
  chapterLink?: (chapterId: number) => string;
  controlsLink?: (semester: SemesterNode) => string;
  /** Teachers: a button to add a contrôle to the semester. */
  addControlLink?: (semester: SemesterNode) => string;
  activeLessonId?: number;
  /** Narrow sidebar: no counts, smaller headings. */
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const empty = semesters.every((s) => s.modules.every((m) => m.chapters.length === 0) && s.controls === 0);
  if (empty) return <p className="text-sm text-slate-500">{t('outline.preparing')}</p>;
  return (
    <div className="space-y-8">
      {semesters.map((s) => (
        <section key={s.id} aria-labelledby={`semester-${s.id}`}>
          <h3 id={`semester-${s.id}`} className={cn('font-extrabold text-ink-950', compact ? 'text-sm' : 'text-lg')}>
            {t('outline.semester', { number: s.number })}
          </h3>
          {s.modules.map((m) => (
            <div key={m.id} className="mt-3">
              <p dir="auto" className="mb-2 text-xs font-bold tracking-wider text-brand-700 uppercase rtl:text-right">{m.title}</p>
              <div className="space-y-3">
                {m.chapters.map((ch, i) => (
                  <ChapterCard key={ch.id} chapter={ch} index={i + 1} lessonLink={lessonLink} chapterLink={chapterLink}
                    activeLessonId={activeLessonId} compact={compact} />
                ))}
                {m.chapters.length === 0 && <p className="text-sm text-slate-400">{t('outline.noChapters')}</p>}
              </div>
            </div>
          ))}
          {s.modules.length === 0 && <p className="mt-2 text-sm text-slate-400">{t('outline.noModules')}</p>}
          <ControlsRow semester={s} link={controlsLink?.(s)} addLink={addControlLink?.(s)} />
        </section>
      ))}
    </div>
  );
}

function ChapterCard({ chapter, index, lessonLink, chapterLink, activeLessonId, compact }: {
  chapter: ChapterNode;
  index: number;
  lessonLink?: (lessonId: number) => string;
  chapterLink?: (chapterId: number) => string;
  activeLessonId?: number;
  compact: boolean;
}) {
  const { t } = useTranslation();
  const lessons = chapter.courses.reduce((n, c) => n + c.lessons.length, 0);
  const title = (
    <>
      <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand-50 text-xs font-bold text-brand-700">{index}</span>
      <span dir="auto" className="min-w-0 flex-1 font-semibold rtl:text-right">{chapter.title}</span>
      {chapterLink && <ChevronRight className="size-4 shrink-0 text-slate-400 rtl:-scale-x-100" aria-hidden />}
    </>
  );
  return (
    <div className="rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-4 py-3">
        {chapterLink ? (
          <Link to={chapterLink(chapter.id)} className="flex items-center gap-3 hover:text-brand-700">{title}</Link>
        ) : <div className="flex items-center gap-3">{title}</div>}
        {!compact && (
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 ps-10 text-xs text-slate-500">
            <Count icon={<FileText className="size-3.5" />} label={t('count.courses', { count: chapter.courses.length })} />
            <Count icon={<Circle className="size-3.5" />} label={t('count.lessons', { count: lessons })} />
            {chapter.quizzes > 0 && <Count icon={<Timer className="size-3.5" />} label={t('count.quizzes', { count: chapter.quizzes })} />}
            {chapter.exercises > 0 && <Count icon={<Dumbbell className="size-3.5" />} label={t('count.exercises', { count: chapter.exercises })} />}
            {chapter.series > 0 && <Count icon={<FileText className="size-3.5" />} label={t('count.series', { count: chapter.series })} />}
            {chapter.tips > 0 && <Count icon={<Lightbulb className="size-3.5 text-amber-500" />} label={t('count.tips', { count: chapter.tips })} />}
          </p>
        )}
      </div>
      {chapter.courses.map((co) => (
        <CourseBlock key={co.id} course={co} lessonLink={lessonLink} activeLessonId={activeLessonId} />
      ))}
      {chapter.courses.length === 0 && <p className="px-4 py-2.5 text-sm text-slate-400">{t('outline.noLessons')}</p>}
    </div>
  );
}

/** The courses of one chapter and their lessons (the chapter page). */
export function CoursesView({ courses, lessonLink, activeLessonId }: {
  courses: CourseNode[];
  lessonLink?: (lessonId: number) => string;
  activeLessonId?: number;
}) {
  const { t } = useTranslation();
  if (courses.length === 0) return <p className="text-sm text-slate-500">{t('outline.noLessons')}</p>;
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {courses.map((co) => <CourseBlock key={co.id} course={co} lessonLink={lessonLink} activeLessonId={activeLessonId} />)}
    </div>
  );
}

function CourseBlock({ course, lessonLink, activeLessonId }: {
  course: CourseNode;
  lessonLink?: (lessonId: number) => string;
  activeLessonId?: number;
}) {
  const { t } = useTranslation();
  return (
    <div>
      <p dir="auto" className="bg-slate-50/70 px-4 py-2 text-xs font-bold tracking-wide text-slate-600 uppercase rtl:text-right">{course.title}</p>
      <ul className="divide-y divide-slate-100">
        {course.lessons.map((l) => <LessonRow key={l.id} lesson={l} lessonLink={lessonLink} active={activeLessonId === l.id} />)}
        {course.lessons.length === 0 && <li className="px-4 py-2.5 text-sm text-slate-400">{t('outline.noLessons')}</li>}
      </ul>
    </div>
  );
}

function LessonRow({ lesson: l, lessonLink, active }: { lesson: LessonNode; lessonLink?: (lessonId: number) => string; active: boolean }) {
  const { t } = useTranslation();
  const icon = l.state === 'MASTERED' ? <CheckCircle2 className="size-4 text-emerald-500" aria-label={t('lessonState.MASTERED')} />
    : l.state === 'IN_PROGRESS' ? <CircleDashed className="size-4 text-amber-500" aria-label={t('lessonState.IN_PROGRESS')} />
      : l.available ? <Circle className="size-4 text-slate-300" aria-hidden />
        : <Lock className="size-4 text-slate-300" aria-label={t('outline.unavailable')} />;
  const body = (
    <>
      {icon}
      <span dir="auto" className="min-w-0 flex-1 truncate rtl:text-right">{l.title}</span>
      <span className="shrink-0 text-xs text-slate-400">{l.available ? formatDuration(l.estimatedMinutes) : t('outline.soon')}</span>
    </>
  );
  return (
    <li>
      {lessonLink && l.available ? (
        <Link to={lessonLink(l.id)} className={cn('flex items-center gap-3 px-4 py-2.5 text-sm transition hover:bg-brand-50/60',
          active && 'bg-brand-50 font-semibold text-brand-700')}>
          {body}
        </Link>
      ) : (
        <div className={cn('flex items-center gap-3 px-4 py-2.5 text-sm', !l.available && 'text-slate-400')}>{body}</div>
      )}
    </li>
  );
}

/** The semester's contrôles: how many, and a link to their list when there is one. */
function ControlsRow({ semester, link, addLink }: { semester: SemesterNode; link?: string; addLink?: string }) {
  const { t } = useTranslation();
  if (addLink) {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-violet-200 bg-violet-50/40 px-4 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><ClipboardCheck className="size-5" aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink-950">{t('outline.controls')}</span>
          <span className="block text-xs text-slate-500">{semester.controls > 0 ? t('count.controls', { count: semester.controls }) : t('outline.noControls')}</span>
        </span>
        {link && semester.controls > 0 && <Link to={link} className="text-sm font-semibold text-violet-700 hover:underline">{t('outline.seeControls')}</Link>}
        <Link to={addLink} className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-violet-600 px-3 text-sm font-semibold text-white hover:bg-violet-700">
          <Plus className="size-4" aria-hidden /> {t('outline.addControl')}
        </Link>
      </div>
    );
  }
  const body = (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><ClipboardCheck className="size-5" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink-950">{t('outline.controls')}</span>
        <span className="block text-xs text-slate-500">
          {semester.controls > 0 ? t('count.controls', { count: semester.controls }) : t('outline.noControls')}
        </span>
      </span>
      {link && <ChevronRight className="size-4 shrink-0 text-slate-400 rtl:-scale-x-100" aria-hidden />}
    </>
  );
  return link && semester.controls > 0 ? (
    <Link to={link} className="mt-3 flex items-center gap-3 rounded-2xl border border-violet-200 bg-violet-50/40 px-4 py-3 hover:border-violet-300">{body}</Link>
  ) : (
    <div className="mt-3 flex items-center gap-3 rounded-2xl border border-dashed border-slate-200 px-4 py-3">{body}</div>
  );
}

function Count({ icon, label }: { icon: React.ReactNode; label: string }) {
  return <span className="inline-flex items-center gap-1" aria-hidden={false}>{icon}{label}</span>;
}
