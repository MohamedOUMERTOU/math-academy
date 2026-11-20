import { Link, useParams } from 'react-router-dom';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, BookOpenCheck, CheckCircle2, CircleDashed, Clock, Dumbbell, FileCheck2, FileText, Lightbulb, Target, Timer } from 'lucide-react';
import { useLearningCurriculum, useLessonView } from '@/hooks/queries';
import type { Series } from '@/types';
import { learningApi } from '@/services/learningApi';
import { errorMessage } from '@/services/api';
import { useAuth } from '@/auth/AuthContext';
import { Markdown } from '@/components/Markdown';
import { ResourceViewer } from '@/components/ResourceViewer';
import { LessonDiscussion } from '@/components/LessonDiscussion';
import { TipBox, TipGrid, tipsOn } from '@/components/LessonTips';
import { ExamList } from '@/components/ExamList';
import { PdfEye } from '@/components/PdfPreview';
import { openSignedUrl } from '@/utils/openSignedUrl';
import { CurriculumOutlineView } from '@/components/CurriculumOutlineView';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { difficultyLabel, DIFFICULTY_TONE, formatBytes, formatDuration, countLabel } from '@/utils/format';
import { Button } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { EXERCISE_PASS_PCT } from '@/utils/format';
import { useTranslation } from 'react-i18next';

/**
 * Lesson reader in four parts: the course (files, optional video, text), the exercise series and quizzes,
 * exam exercises of the chapter, and the tips; then previous / next navigation and the questions.
 */
export function LessonPage() {
  const id = Number(useParams().lessonId);
  const { data, isLoading, error, refetch } = useLessonView(id);
  const { hasRole } = useAuth();
  const isStudent = hasRole('STUDENT');
  const toast = useToast();
  const { t } = useTranslation(['student', 'common']);
  const queryClient = useQueryClient();
  const complete = useMutation({
    mutationFn: () => learningApi.complete(id),
    onSuccess: (p) => {
      if (p.curriculumCompleted) toast.success(t('lesson.curriculumCompleted'));
      else if (p.lessonMastered) toast.success(t('lesson.mastered', { pct: p.progressPercent }));
      else toast.info(t('lesson.readNotMastered'));
      void queryClient.invalidateQueries({ queryKey: ['student'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  // the programme outline beside the lesson (students only: it needs an enrolment)
  const outline = useLearningCurriculum(isStudent && data ? data.lesson.curriculumId : NaN);

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  const l = data.lesson;
  const seriesCount = data.series.length + data.exercises.length + data.quizzes.length;

  return (
    <article className="mx-auto max-w-7xl space-y-8">
      <header className="ink-band overflow-hidden rounded-[22px] p-6 text-ink-950 sm:p-8">
        <nav className="text-sm text-slate-600" aria-label={t('lesson.breadcrumb')}>
          <Link to={`/student/curricula/${l.curriculumId}`} className="font-medium text-brand-700 hover:text-ink-950"><bdi>{l.curriculumTitle}</bdi></Link>
          <span className="mx-2" aria-hidden>/</span><bdi>{l.categoryName}</bdi><span className="mx-2" aria-hidden>/</span><bdi>{l.chapterTitle}</bdi>
        </nav>
        <h1 className="mt-4 text-3xl leading-tight font-extrabold tracking-tight text-ink-950 sm:text-[2.5rem]"><bdi>{l.lessonTitle}</bdi></h1>
        {l.lessonSummary && <p className="mt-3 max-w-3xl text-lg leading-relaxed text-slate-600"><bdi>{l.lessonSummary}</bdi></p>}
        <p className="mt-5 flex flex-wrap items-center gap-3 text-sm text-slate-700">
          <span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden /> {formatDuration(data.estimatedMinutes)}</span>
          {data.mastered && <Badge variant="green"><CheckCircle2 className="size-3" /> {t('lesson.badgeMastered')}</Badge>}
          {isStudent && !data.mastered && data.read && <Badge variant="amber"><CircleDashed className="size-3" /> {t('lesson.badgeRead')}</Badge>}
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-8">
          {/* the parts of the lesson, always at hand while scrolling */}
          <nav aria-label={t('lesson.sections')} className="sticky top-16 z-10 -mx-1 flex flex-wrap gap-2 bg-paper/95 px-1 py-2 backdrop-blur">
            <SectionLink href="#cours" label={t('lesson.course')} />
            {seriesCount > 0 && <SectionLink href="#series" label={t('lesson.series')} count={seriesCount} />}
            {data.exams.length > 0 && <SectionLink href="#examens" label={t('lesson.exams')} count={data.exams.length} />}
            {data.tips.length > 0 && <SectionLink href="#astuces" label={t('common:tips.title')} count={data.tips.length} tips />}
          </nav>

          {/* 1. course: files (PDF, optional video), text, tips on the course */}
          <section id="cours" className="scroll-mt-32 space-y-5">
            <h2 className="text-xl font-bold">{t('lesson.course')}</h2>
            {data.resources.length > 0 && <ResourceViewer resources={data.resources} openCourse />}
            {data.bodyMarkdown.trim() !== '' && <div className={cn(cardClasses, 'px-6 py-8 sm:px-10')}><Markdown>{data.bodyMarkdown}</Markdown></div>}
            <TipBox tips={tipsOn(data.tips, 'COURSE')} title={t('common:tips.onCourse')} open />
          </section>

          {/* 2. exercise series and quizzes */}
          {seriesCount > 0 && (
            <section id="series" className="scroll-mt-32 space-y-4">
              <h2 className="text-xl font-bold">{t('lesson.series')}</h2>
              {isStudent && data.assessments > 0 && (
                <div className={cn(cardClasses, 'flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:gap-6', data.mastered && 'border-emerald-200 bg-emerald-50/40')}>
                  <div className="flex items-start gap-3 sm:flex-1">
                    <Target className={cn('mt-0.5 size-5 shrink-0', data.mastered ? 'text-emerald-600' : 'text-brand-600')} aria-hidden />
                    <div>
                      <h3 className="font-semibold">{data.mastered ? t('lesson.masteredTitle') : t('lesson.toValidateTitle')}</h3>
                      <p className="mt-0.5 text-sm text-slate-600">
                        {data.mastered ? t('lesson.masteredText') : t('lesson.toValidateText', { pct: EXERCISE_PASS_PCT })}
                      </p>
                    </div>
                  </div>
                  <div className="sm:w-48">
                    <p className="mb-1 text-end text-sm font-semibold text-slate-700">{t('lesson.passedCount', { passed: data.passedAssessments, total: data.assessments })}</p>
                    <ProgressBar value={(data.passedAssessments * 100) / data.assessments} label={t('lesson.assessmentsPassed')} />
                  </div>
                </div>
              )}
              {data.series.length > 0 && (
                <ul className="grid gap-4 md:grid-cols-2">
                  {data.series.map((x) => (
                    <li key={`s${x.id}`} className="space-y-2">
                      <SeriesCard series={x} />
                      <TipBox tips={tipsOn(data.tips, 'SERIES', x.id)} />
                    </li>
                  ))}
                </ul>
              )}
              <ul className="grid gap-4 md:grid-cols-2">
                {data.exercises.map((e) => (
                  <li key={`e${e.id}`} className="space-y-2">
                    <Link to={`/student/exercises/${e.id}`} className={cn(cardClasses, 'flex items-start gap-4 p-5 hover:border-brand-200')}>
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><Dumbbell className="size-5" aria-hidden /></span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-ink-950">{e.title}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <Badge variant={DIFFICULTY_TONE[e.difficulty]}>{difficultyLabel(e.difficulty)}</Badge>
                          {countLabel('questions', e.questionCount)}
                          {e.bestScore != null && (
                            <span className={cn('font-semibold', exercisePassed(e.bestScore, e.maxScore) ? 'text-emerald-600' : 'text-slate-700')}>
                              {exercisePassed(e.bestScore, e.maxScore) && <CheckCircle2 className="me-0.5 inline size-3.5 align-[-2px]" />}
                              {t('lesson.bestScore', { score: Number(e.bestScore), max: Number(e.maxScore) })}
                            </span>
                          )}
                        </p>
                      </div>
                    </Link>
                    <TipBox tips={tipsOn(data.tips, 'EXERCISE', e.id)} />
                  </li>
                ))}
                {data.quizzes.map((q) => (
                  <li key={`q${q.id}`}>
                    <Link to={`/student/quizzes/${q.id}`} className={cn(cardClasses, 'flex items-start gap-4 p-5 hover:border-brand-200')}>
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><Timer className="size-5" aria-hidden /></span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-ink-950">{q.title}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {countLabel('questions', q.questionCount)} · {q.timeLimitMinutes ? formatDuration(q.timeLimitMinutes) : t('lesson.noTimeLimit')} · {t('lesson.attemptsUsed', { used: q.attemptsUsed, max: q.maxAttempts })}
                        </p>
                        {q.bestScorePct != null && (
                          <p className={`mt-1 text-xs font-semibold ${q.passed ? 'text-emerald-600' : 'text-red-600'}`}>{t('lesson.bestPct', { pct: q.bestScorePct })}</p>
                        )}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 3. exam papers covering the chapter */}
          {data.exams.length > 0 && (
            <section id="examens" className="scroll-mt-32">
              <h2 className="text-xl font-bold">{t('lesson.exams')}</h2>
              <p className="mt-1 mb-4 text-sm text-slate-600">{t('lesson.examsHint')}</p>
              <ExamList exams={data.exams} canOpen={isStudent}
                extra={(exam) => <TipBox tips={tipsOn(data.tips, 'EXAM', exam.id)} />} />
            </section>
          )}

          {/* 4. every tip of the lesson */}
          {data.tips.length > 0 && (
            <section id="astuces" className="scroll-mt-32">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold"><Lightbulb className="size-5 text-amber-600" aria-hidden /> {t('lesson.allTips')}</h2>
              <TipGrid tips={data.tips} targets={{ series: data.series, exams: data.exams, exercises: data.exercises }} />
            </section>
          )}

          <footer className="space-y-4">
            {isStudent && !data.read && (
              <div className="flex justify-end">
                <Button variant="outline" disabled={complete.isPending} onClick={() => complete.mutate()}>
                  <BookOpenCheck className="size-4" /> {t('lesson.markRead')}
                </Button>
              </div>
            )}
            {(data.previousLessonId || data.nextLessonId) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {data.previousLessonId ? (
                  <Link to={`/student/lessons/${data.previousLessonId}`} className={cn(cardClasses, 'flex items-center gap-3 p-4 hover:border-brand-200')}>
                    <ArrowLeft className="size-5 shrink-0 text-brand-600 rtl:-scale-x-100" aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold tracking-wide text-slate-500 uppercase">{t('lesson.previousLesson')}</span>
                      <span dir="auto" className="block truncate font-semibold text-ink-950 rtl:text-right">{data.previousLessonTitle}</span>
                    </span>
                  </Link>
                ) : <span className="hidden sm:block" />}
                {data.nextLessonId && (
                  <Link to={`/student/lessons/${data.nextLessonId}`} className="flex items-center justify-end gap-3 rounded-2xl bg-ink-950 p-4 text-end text-white hover:bg-ink-900">
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold tracking-wide text-brand-200 uppercase">{t('lesson.nextLesson')}</span>
                      <span dir="auto" className="block truncate font-semibold">{data.nextLessonTitle}</span>
                    </span>
                    <ArrowRight className="size-5 shrink-0 text-brand-300 rtl:-scale-x-100" aria-hidden />
                  </Link>
                )}
              </div>
            )}
          </footer>

          <LessonDiscussion lessonId={id} canAsk={isStudent} />
        </div>

        {outline.data && (
          <aside className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto">
            <div className={cn(cardClasses, 'p-5')}>
              <h2 className="text-xs font-bold tracking-wider text-slate-500 uppercase">{t('lesson.inThisCurriculum')}</h2>
              <Link to={`/student/curricula/${l.curriculumId}`} className="mt-3 flex items-center gap-4 rounded-xl p-1 hover:bg-brand-50/60">
                <ProgressRing value={outline.data.progressPercent} size={64} label={t('lesson.curriculumProgress')} />
                <span className="min-w-0">
                  <span dir="auto" className="block font-bold text-ink-950 rtl:text-right">{l.curriculumTitle}</span>
                  <span className="mt-0.5 block text-sm text-slate-600">{t('dashboard.lessonsDone', { done: outline.data.completedLessons, total: outline.data.totalLessons })}</span>
                </span>
              </Link>
              <div className="mt-5">
                <CurriculumOutlineView categories={outline.data.outline.categories} activeLessonId={id}
                  lessonLink={(lessonId) => `/student/lessons/${lessonId}`} />
              </div>
            </div>
          </aside>
        )}
      </div>
    </article>
  );
}

/** Same threshold as the server: the best graded attempt reaches EXERCISE_PASS_PCT of the points. */
function exercisePassed(best: number | null, max: number | null): boolean {
  if (best == null || max == null || Number(max) === 0) return false;
  return (Number(best) * 100) / Number(max) >= EXERCISE_PASS_PCT - 0.5;
}

/** A chip of the sticky menu that jumps to one part of the lesson. */
function SectionLink({ href, label, count, tips = false }: { href: string; label: string; count?: number; tips?: boolean }) {
  return (
    <a href={href} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-ink-950 hover:border-brand-300">
      {label}
      {count != null && <span className={cn('rounded-full px-2 text-xs', tips ? 'bg-amber-100 text-amber-900' : 'bg-brand-50 text-brand-800')}>{count}</span>}
    </a>
  );
}

/** A series: its difficulty, then the statement and the solution, each opened as a PDF through a short-lived link. */
function SeriesCard({ series }: { series: Series }) {
  const { t } = useTranslation(['student', 'common']);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const open = (resourceId: number) => {
    setBusy(true);
    void openSignedUrl(() => learningApi.accessUrl(resourceId), (e) => toast.error(errorMessage(e))).finally(() => setBusy(false));
  };
  return (
    <div className={cn(cardClasses, 'flex flex-col gap-3 p-5')}>
      <div className="flex items-start gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-red-50 text-red-600"><FileText className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p dir="auto" className="font-semibold text-ink-950 rtl:text-right">{series.title}</p>
          <p className="mt-1"><Badge variant={DIFFICULTY_TONE[series.difficulty]}>{difficultyLabel(series.difficulty)}</Badge></p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {series.statement && (
          <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={busy} onClick={() => open(series.statement!.id)}>
            <FileText className="size-4 text-red-500" /> {t('lesson.statement')}
            {series.statement.sizeBytes != null && <span className="text-xs text-slate-400">{formatBytes(series.statement.sizeBytes)}</span>}
          </Button>
        )}
        {series.statement && <PdfEye cacheKey={['resource', series.statement.id]} fetchUrl={() => learningApi.accessUrl(series.statement!.id)} title={t('lesson.statement')} />}
        {series.solution && (
          <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={busy} onClick={() => open(series.solution!.id)}>
            <FileCheck2 className="size-4 text-emerald-600" /> {t('lesson.solution')}
            {series.solution.sizeBytes != null && <span className="text-xs text-slate-400">{formatBytes(series.solution.sizeBytes)}</span>}
          </Button>
        )}
        {series.solution && <PdfEye cacheKey={['resource', series.solution.id]} fetchUrl={() => learningApi.accessUrl(series.solution!.id)} title={t('lesson.solution')} />}
      </div>
    </div>
  );
}
