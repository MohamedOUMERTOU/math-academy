import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, BookOpenCheck, CheckCircle2, CircleDashed, Clock, Network, NotebookText, Target } from 'lucide-react';
import { useLearningCurriculum, useLessonView } from '@/hooks/queries';
import type { Resource } from '@/types';
import { learningApi } from '@/services/learningApi';
import { errorMessage } from '@/services/api';
import { useAuth } from '@/auth/AuthContext';
import { Markdown } from '@/components/Markdown';
import { ResourcePreview, ResourceViewer } from '@/components/ResourceViewer';
import { LessonDiscussion } from '@/components/LessonDiscussion';
import { CurriculumOutlineView } from '@/components/CurriculumOutlineView';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { formatDuration, EXERCISE_PASS_PCT } from '@/utils/format';
import { Button, buttonVariants } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useTranslation } from 'react-i18next';

/**
 * Lesson reader: the course (files, optional video, text), then the lesson's summary and mind map; the chapter's
 * quizzes and exercises decide mastery. Then previous / next navigation and the questions.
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
  const chapterLink = `/student/chapters/${l.chapterId}`;

  return (
    <article className="mx-auto max-w-7xl space-y-8">
      <header className="ink-band overflow-hidden rounded-[22px] p-6 text-ink-950 sm:p-8">
        <nav className="text-sm text-slate-600" aria-label={t('lesson.breadcrumb')}>
          <Link to={`/student/curricula/${l.curriculumId}`} className="font-medium text-brand-700 hover:text-ink-950"><bdi>{l.curriculumTitle}</bdi></Link>
          <span className="mx-2" aria-hidden>/</span>{t('common:outline.semester', { number: l.semesterNumber })}
          <span className="mx-2" aria-hidden>/</span><bdi>{l.moduleTitle}</bdi>
          <span className="mx-2" aria-hidden>/</span>
          <Link to={chapterLink} className="font-medium text-brand-700 hover:text-ink-950"><bdi>{l.chapterTitle}</bdi></Link>
          <span className="mx-2" aria-hidden>/</span><bdi>{l.courseTitle}</bdi>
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
          <nav aria-label={t('lesson.sections')} className="sticky top-16 z-10 -mx-1 flex flex-wrap gap-2 bg-paper/95 px-1 py-2 backdrop-blur">
            <SectionLink href="#cours" label={t('lesson.course')} />
            {data.summary && <SectionLink href="#resume" label={t('lesson.summary')} />}
            {data.mindMap && <SectionLink href="#carte-mentale" label={t('lesson.mindMap')} />}
          </nav>

          {/* 1. the course: files (PDF, optional video) and text */}
          <section id="cours" className="scroll-mt-32 space-y-5">
            <h2 className="text-xl font-bold">{t('lesson.course')}</h2>
            {data.resources.length > 0 && <ResourceViewer resources={data.resources} openCourse />}
            {data.bodyMarkdown.trim() !== '' && <div className={cn(cardClasses, 'px-6 py-8 sm:px-10')}><Markdown>{data.bodyMarkdown}</Markdown></div>}
          </section>

          {/* 2. the lesson's summary and mind map */}
          {data.summary && <LessonFile id="resume" title={t('lesson.summary')} icon={<NotebookText className="size-5 text-brand-600" aria-hidden />} file={data.summary} />}
          {data.mindMap && <LessonFile id="carte-mentale" title={t('lesson.mindMap')} icon={<Network className="size-5 text-violet-600" aria-hidden />} file={data.mindMap} />}

          {/* 3. mastery: the chapter's quizzes and exercises */}
          {isStudent && data.assessments > 0 && (
            <div className={cn(cardClasses, 'flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:gap-6', data.mastered && 'border-emerald-200 bg-emerald-50/40')}>
              <div className="flex items-start gap-3 sm:flex-1">
                <Target className={cn('mt-0.5 size-5 shrink-0', data.mastered ? 'text-emerald-600' : 'text-brand-600')} aria-hidden />
                <div>
                  <h3 className="font-semibold">{data.mastered ? t('lesson.masteredTitle') : t('lesson.toValidateTitle')}</h3>
                  <p className="mt-0.5 text-sm text-slate-600">
                    {data.mastered ? t('lesson.masteredText') : t('lesson.toValidateText', { pct: EXERCISE_PASS_PCT })}
                  </p>
                  {!data.mastered && (
                    <Link to={`${chapterLink}?tab=quiz`} className={cn(buttonVariants({ variant: 'outline' }), 'mt-3')}>{t('lesson.goToQuizzes')}</Link>
                  )}
                </div>
              </div>
              <div className="sm:w-48">
                <p className="mb-1 text-end text-sm font-semibold text-slate-700">{t('lesson.passedCount', { passed: data.passedAssessments, total: data.assessments })}</p>
                <ProgressBar value={(data.passedAssessments * 100) / data.assessments} label={t('lesson.assessmentsPassed')} />
              </div>
            </div>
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
                <CurriculumOutlineView compact semesters={outline.data.outline.semesters} activeLessonId={id}
                  lessonLink={(lessonId) => `/student/lessons/${lessonId}`}
                  chapterLink={(chapterId) => `/student/chapters/${chapterId}`}
                  controlsLink={(s) => `/student/curricula/${l.curriculumId}/semesters/${s.id}/controls`} />
              </div>
            </div>
          </aside>
        )}
      </div>
    </article>
  );
}

/** The summary or the mind map: an image or a PDF shown in the page. */
function LessonFile({ id, title, icon, file }: { id: string; title: string; icon: React.ReactNode; file: Resource }) {
  return (
    <section id={id} className="scroll-mt-32 space-y-3">
      <h2 className="flex items-center gap-2 text-xl font-bold">{icon} {title}</h2>
      <div className={cn(cardClasses, 'overflow-hidden')}>
        <ResourcePreview resource={{ ...file, title }} />
      </div>
    </section>
  );
}

/** A chip of the sticky menu that jumps to one part of the lesson. */
function SectionLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-ink-950 hover:border-brand-300">
      {label}
    </a>
  );
}
