import { Link } from 'react-router-dom';
import {
  Activity as ActivityIcon, Award, BookOpen, CheckCircle2, ClipboardCheck, Clock, Compass, Hourglass, NotebookPen, PlayCircle, Target, TrendingUp,
} from 'lucide-react';
import { useStudentDashboard } from '@/hooks/queries';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { StatCard } from '@/components/ui/StatCard';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { CurriculumThumbnail } from '@/components/CurriculumThumbnail';
import { CurriculumCard } from '@/components/CurriculumCard';
import { EnrollmentStatusBadge } from '@/components/StatusBadges';
import { ResultsTable } from './StudentResultsPage';
import { timeAgo } from '@/utils/format';
import type { Activity } from '@/types';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { cardClasses } from '@/components/ui/card';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import { enrollmentStatusLabel } from '@/utils/format';
import type { EnrollmentStatus } from '@/types';

const ACTIVITY_ICON: Record<Activity['type'], typeof BookOpen> = {
  ENROLLMENT: BookOpen,
  CURRICULUM_COMPLETED: Award,
  LESSON_COMPLETED: CheckCircle2,
  LESSON_OPENED: PlayCircle,
};

const ENROLLMENT_WORDS: Record<string, EnrollmentStatus> = {
  'en attente': 'PENDING', validée: 'ACTIVE', refusée: 'REJECTED', annulée: 'CANCELLED', terminée: 'COMPLETED',
};

/** The API writes activity entries in French ("Leçon lue : X"); rebuild them in the interface language from their type. */
function activityText(a: Activity): { title: string; description: string } {
  const t = (key: string, options?: Record<string, unknown>) => i18n.t(key as never, { ns: 'student', ...options }) as string;
  const name = (prefix: RegExp) => a.title.replace(prefix, '');
  switch (a.type) {
    case 'ENROLLMENT': {
      const status = ENROLLMENT_WORDS[a.description.replace(/^Statut : /, '')];
      return {
        title: t('dashboard.activity.enrollment', { name: name(/^Inscription à /) }),
        description: status ? t('dashboard.activity.status', { status: enrollmentStatusLabel(status).toLowerCase() }) : a.description,
      };
    }
    case 'CURRICULUM_COMPLETED':
      return { title: t('dashboard.activity.curriculumCompleted', { name: name(/^Programme terminé : /) }), description: t('dashboard.activity.congrats') };
    case 'LESSON_COMPLETED':
      return { title: t('dashboard.activity.lessonRead', { name: name(/^Leçon lue : /) }), description: a.description };
    case 'LESSON_OPENED':
      return { title: t('dashboard.activity.lessonOpened', { name: name(/^Leçon ouverte : /) }), description: a.description };
    default:
      return { title: a.title, description: a.description };
  }
}

export function StudentDashboardPage() {
  const { t } = useTranslation(['student', 'common']);
  const { data, isLoading, error, refetch } = useStudentDashboard();
  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const firstName = data.profile.firstName ?? '';
  const learning = data.enrolled.filter((c) => c.status !== 'PENDING');
  const pending = data.enrolled.filter((c) => c.status === 'PENDING');
  // the programme to pick up again: the first one still in progress
  const current = learning.find((c) => c.status === 'ACTIVE' && c.nextLessonId != null) ?? null;

  return (
    <div className="space-y-10">
      <section className="ink-band overflow-hidden rounded-[22px] text-white">
        <div className="flex flex-wrap items-center gap-7 p-6 sm:p-8">
          <div className="min-w-0 flex-[1_1_380px]">
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-[2.125rem]">{t('dashboard.hello', { name: firstName })}</h1>
            <p className="mt-2 max-w-xl leading-relaxed text-brand-200">{t('dashboard.subtitle')}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {current ? (
                <Link to={`/student/lessons/${current.nextLessonId}`} className={cn(buttonVariants({ size: 'lg' }), 'bg-white text-ink-950 shadow-none hover:bg-brand-50')}>
                  <PlayCircle className="size-5" /> <span className="truncate"><bdi>{t('dashboard.resume', { title: current.nextLessonTitle })}</bdi></span>
                </Link>
              ) : (
                <Link to="/curricula" className={cn(buttonVariants({ size: 'lg' }), 'bg-white text-ink-950 shadow-none hover:bg-brand-50')}>
                  <Compass className="size-5" /> {t('dashboard.findCurriculum')}
                </Link>
              )}
            </div>
          </div>
          {current && (
            <Link to={`/student/curricula/${current.curriculumId}`}
              className="flex min-w-0 flex-[0_1_320px] items-center gap-4 rounded-2xl border border-ink-700 bg-ink-900 p-4 hover:border-ink-600">
              <ProgressRing value={current.progressPercent} onDark label={t('dashboard.progressOf', { title: current.title })} />
              <span className="min-w-0">
                <span dir="auto" className="block font-bold text-white rtl:text-right">{current.title}</span>
                <span className="mt-1 block text-sm text-brand-200">{t('dashboard.lessonsDone', { done: current.completedLessons, total: current.totalLessons })}</span>
              </span>
            </Link>
          )}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={BookOpen} label={t('dashboard.activeCurricula')} value={data.activeCurricula} hint={t('dashboard.completedCurricula', { count: data.completedCurricula })} accent="blue" />
        <StatCard icon={CheckCircle2} label={t('dashboard.masteredLessons')} value={data.completedLessons} hint={t('dashboard.averageProgress', { pct: data.averageProgress })} accent="violet" />
        <StatCard icon={Target} label={t('dashboard.exercisesWorked')} value={data.exercisesAttempted} accent="green" />
        <StatCard icon={TrendingUp} label={t('dashboard.quizAverage')} value={data.quizzesTaken ? `${data.averageQuizScore} %` : '—'} hint={t('dashboard.quizAttempts', { count: data.quizzesTaken })} accent="amber" />
      </div>

      {data.mistakesToReview > 0 && (
        <Link to="/student/mistakes" className={cn(cardClasses, 'flex items-center gap-4 border-amber-200 bg-amber-50/60 p-5 hover:bg-amber-50')}>
          <NotebookPen className="size-6 shrink-0 text-amber-600" aria-hidden />
          <div>
            <p className="font-semibold">{t('dashboard.mistakes', { count: data.mistakesToReview })}</p>
            <p className="text-sm text-amber-900">{t('dashboard.mistakesHint')}</p>
          </div>
        </Link>
      )}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section>
          <h2 className="mb-4 text-lg font-bold">{t('dashboard.myLearning')}</h2>
          {learning.length === 0 ? (
            <EmptyState icon={BookOpen} title={t('dashboard.noCurriculum')} description={t('dashboard.noCurriculumHint')}
              action={<Link to="/curricula" className={buttonVariants()}>{t('curricula.browse')}</Link>} />
          ) : (
            <ul className="space-y-4">
              {learning.map((c) => (
                <li key={c.enrollmentId} className={cn(cardClasses, 'flex flex-col gap-4 p-4 sm:flex-row sm:items-center')}>
                  <div className="aspect-video w-full shrink-0 overflow-hidden rounded-xl sm:w-40">
                    <CurriculumThumbnail url={c.thumbnailUrl} title={c.title} id={c.curriculumId} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 dir="auto" className="truncate font-semibold rtl:text-right">{c.title}</h3>
                      <EnrollmentStatusBadge status={c.status} />
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <ProgressBar value={c.progressPercent} label={t('dashboard.progressOf', { title: c.title })} />
                      <span className="shrink-0 text-end text-sm font-semibold whitespace-nowrap text-slate-700">{c.progressPercent}&nbsp;%</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {t('dashboard.lessonsDone', { done: c.completedLessons, total: c.totalLessons })}{c.nextLessonTitle ? t('dashboard.nextLesson', { title: c.nextLessonTitle }) : ''}
                    </p>
                  </div>
                  <Link to={c.nextLessonId ? `/student/lessons/${c.nextLessonId}` : `/student/curricula/${c.curriculumId}`} className={cn(buttonVariants(), 'shrink-0')}>
                    <PlayCircle className="size-4" /> {c.status === 'COMPLETED' ? t('common:buttons.review') : c.completedLessons === 0 ? t('common:buttons.start') : t('common:buttons.continue')}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {pending.length > 0 && (
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-900"><Hourglass className="size-4" /> {t('dashboard.pending')}</p>
              <ul className="mt-2 list-inside list-disc text-sm text-amber-800">
                {pending.map((c) => <li key={c.enrollmentId}>{c.title}</li>)}
              </ul>
            </div>
          )}

          <div className="mt-10">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold"><ClipboardCheck className="size-5 text-brand-600" /> {t('dashboard.latestResults')}</h2>
              <Link to="/student/results" className="link text-sm">{t('dashboard.allResults')}</Link>
            </div>
            {data.recentResults.length === 0
              ? <p className="text-sm text-slate-500">{t('dashboard.noResults')}</p>
              : <ResultsTable results={data.recentResults} />}
          </div>
        </section>

        <aside className="space-y-8">
          <section className={cn(cardClasses, 'p-5')}>
            <h2 className="flex items-center gap-2 font-bold"><ActivityIcon className="size-4 text-brand-600" /> {t('dashboard.recentActivity')}</h2>
            {data.recentActivities.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">{t('dashboard.noActivity')}</p>
            ) : (
              <ol className="mt-4 space-y-4">
                {data.recentActivities.map((a, i) => {
                  const Icon = ACTIVITY_ICON[a.type];
                  return (
                    <li key={i} className="flex gap-3">
                      <Icon className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden />
                      <div className="min-w-0">
                        <Link to={a.link} className="block truncate text-sm font-medium text-slate-800 hover:text-brand-700">{activityText(a).title}</Link>
                        <p className="flex items-center gap-1 text-xs text-slate-500"><Clock className="size-3" />{timeAgo(a.occurredAt)} · {activityText(a).description}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
          {data.unreadNotifications > 0 && (
            <Link to="/notifications" className={cn(cardClasses, 'block p-5 hover:border-brand-200')}>
              <p className="font-semibold">{t('dashboard.unread', { count: data.unreadNotifications })}</p>
              <p className="text-sm text-brand-600">{t('dashboard.seeNotifications')}</p>
            </Link>
          )}
        </aside>
      </div>

      {data.recommended.length > 0 && (
        <section>
          <h2 className="mb-4 text-lg font-bold">{t('dashboard.otherCurricula')}</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.recommended.map((c) => <CurriculumCard key={c.id} curriculum={c} />)}
          </div>
        </section>
      )}
    </div>
  );
}
