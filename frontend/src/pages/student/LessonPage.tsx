import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, BookOpenCheck, CheckCircle2, CircleDashed, Clock, Dumbbell, Target, Timer } from 'lucide-react';
import { useLessonView } from '@/hooks/queries';
import { learningApi } from '@/services/learningApi';
import { errorMessage } from '@/services/api';
import { useAuth } from '@/auth/AuthContext';
import { Markdown } from '@/components/Markdown';
import { ResourceViewer } from '@/components/ResourceViewer';
import { LessonDiscussion } from '@/components/LessonDiscussion';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { difficultyLabel, DIFFICULTY_TONE, formatDuration, countLabel } from '@/utils/format';
import { Button, buttonVariants } from '@/components/ui/button';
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

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  const l = data.lesson;

  return (
    <article className="mx-auto max-w-4xl space-y-8">
      <nav className="text-sm text-slate-500" aria-label={t('lesson.breadcrumb')}>
        <Link to={`/student/curricula/${l.curriculumId}`} className="link">{l.curriculumTitle}</Link>
        <span className="mx-2">/</span>{l.categoryName}<span className="mx-2">/</span>{l.chapterTitle}
      </nav>

      <header>
        <h1 className="text-3xl font-bold tracking-tight"><bdi>{l.lessonTitle}</bdi></h1>
        <p className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span className="inline-flex items-center gap-1"><Clock className="size-4" /> {formatDuration(data.estimatedMinutes)}</span>
          {data.mastered && <Badge variant="green"><CheckCircle2 className="size-3" /> {t('lesson.badgeMastered')}</Badge>}
          {isStudent && !data.mastered && data.read && <Badge variant="amber"><CircleDashed className="size-3" /> {t('lesson.badgeRead')}</Badge>}
        </p>
        {l.lessonSummary && <p className="mt-3 text-lg text-slate-600"><bdi>{l.lessonSummary}</bdi></p>}
      </header>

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
              <Dumbbell className="mt-0.5 size-5 text-brand-600" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{e.title}</p>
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
            <Link key={`q${q.id}`} to={`/student/quizzes/${q.id}`} className={cn(cardClasses, 'flex items-start gap-4 p-5 hover:border-violet-200')}>
              <Timer className="mt-0.5 size-5 text-violet-600" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{q.title}</p>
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

      <LessonDiscussion lessonId={id} canAsk={isStudent} />

      <footer className="flex flex-col gap-4 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
        {data.previousLessonId ? (
          <Link to={`/student/lessons/${data.previousLessonId}`} className={buttonVariants({ variant: 'ghost' })}><ArrowLeft className="size-4 rtl:-scale-x-100" /> {data.previousLessonTitle}</Link>
        ) : <span />}
        <div className="flex flex-wrap gap-3">
          {isStudent && !data.read && (
            <Button variant="outline" disabled={complete.isPending} onClick={() => complete.mutate()}>
              <BookOpenCheck className="size-4" /> {t('lesson.markRead')}
            </Button>
          )}
          {data.nextLessonId && (
            <Link to={`/student/lessons/${data.nextLessonId}`} className={buttonVariants()}>{data.nextLessonTitle} <ArrowRight className="size-4 rtl:-scale-x-100" /></Link>
          )}
        </div>
      </footer>
    </article>
  );
}

/** Same threshold as the server: the best graded attempt reaches EXERCISE_PASS_PCT of the points. */
function exercisePassed(best: number | null, max: number | null): boolean {
  if (best == null || max == null || Number(max) === 0) return false;
  return (Number(best) * 100) / Number(max) >= EXERCISE_PASS_PCT - 0.5;
}
