import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, BookOpenCheck, CheckCircle2, CircleDashed, Clock, Dumbbell, Target, Timer } from 'lucide-react';
import { useLearningCurriculum, useLessonView } from '@/hooks/queries';
import { learningApi } from '@/services/learningApi';
import { errorMessage } from '@/services/api';
import { useAuth } from '@/auth/AuthContext';
import { Markdown } from '@/components/Markdown';
import { ResourceViewer } from '@/components/ResourceViewer';
import { LessonDiscussion } from '@/components/LessonDiscussion';
import { CurriculumOutlineView } from '@/components/CurriculumOutlineView';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { difficultyLabel, DIFFICULTY_TONE, formatDuration, countLabel } from '@/utils/format';
import { Button } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { EXERCISE_PASS_PCT } from '@/utils/format';
import { useTranslation } from 'react-i18next';

/** Lesson reader: published content, files, exercises, quizzes and previous / next navigation. */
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
          <section className={cn(cardClasses, 'px-6 py-8 sm:px-10')}><Markdown>{data.bodyMarkdown}</Markdown></section>

          {data.resources.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-bold">{t('lesson.resources')}</h2>
              <ResourceViewer resources={data.resources} />
            </section>
          )}

          {isStudent && data.assessments > 0 && (
            <section className={cn(cardClasses, 'flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:gap-6', data.mastered && 'border-emerald-200 bg-emerald-50/40')}>
              <div className="flex items-start gap-3 sm:flex-1">
                <Target className={cn('mt-0.5 size-5 shrink-0', data.mastered ? 'text-emerald-600' : 'text-brand-600')} aria-hidden />
                <div>
                  <h2 className="font-semibold">{data.mastered ? t('lesson.masteredTitle') : t('lesson.toValidateTitle')}</h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    {data.mastered
                      ? t('lesson.masteredText')
                      : t('lesson.toValidateText', { pct: EXERCISE_PASS_PCT })}
                  </p>
                </div>
              </div>
              <div className="sm:w-48">
                <p className="mb-1 text-end text-sm font-semibold text-slate-700">{t('lesson.passedCount', { passed: data.passedAssessments, total: data.assessments })}</p>
                <ProgressBar value={(data.passedAssessments * 100) / data.assessments} label={t('lesson.assessmentsPassed')} />
              </div>
            </section>
          )}

          {(data.exercises.length > 0 || data.quizzes.length > 0) && (
            <section className="grid gap-4 md:grid-cols-2">
              {data.exercises.map((e) => (
                <Link key={`e${e.id}`} to={`/student/exercises/${e.id}`} className={cn(cardClasses, 'flex items-start gap-4 p-5 hover:border-brand-200')}>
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
              ))}
              {data.quizzes.map((q) => (
                <Link key={`q${q.id}`} to={`/student/quizzes/${q.id}`} className={cn(cardClasses, 'flex items-start gap-4 p-5 hover:border-brand-200')}>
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
              ))}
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
