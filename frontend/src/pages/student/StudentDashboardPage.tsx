import { Link } from 'react-router-dom';
import {
  Activity as ActivityIcon, Award, BookOpen, CheckCircle2, ClipboardCheck, Clock, Compass, Hourglass, PlayCircle, Target, TrendingUp,
} from 'lucide-react';
import { useStudentDashboard } from '@/hooks/queries';
import { PageHeader } from '@/components/ui/PageHeader';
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

const ACTIVITY_ICON: Record<Activity['type'], typeof BookOpen> = {
  ENROLLMENT: BookOpen,
  CURRICULUM_COMPLETED: Award,
  LESSON_COMPLETED: CheckCircle2,
  LESSON_OPENED: PlayCircle,
};

export function StudentDashboardPage() {
  const { data, isLoading, error, refetch } = useStudentDashboard();
  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const firstName = data.profile.firstName ?? '';
  const learning = data.enrolled.filter((c) => c.status !== 'PENDING');
  const pending = data.enrolled.filter((c) => c.status === 'PENDING');

  return (
    <div className="space-y-10">
      <PageHeader
        title={`Bonjour ${firstName} 👋`}
        description="Voici où vous en êtes. Continuez sur cette lancée !"
        actions={<Link to="/curricula" className={buttonVariants()}><Compass className="size-4" /> Trouver un programme</Link>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={BookOpen} label="Programmes en cours" value={data.activeCurricula} hint={`${data.completedCurricula} terminé(s)`} accent="blue" />
        <StatCard icon={CheckCircle2} label="Leçons terminées" value={data.completedLessons} hint={`${data.averageProgress} % de progression moyenne`} accent="violet" />
        <StatCard icon={Target} label="Exercices travaillés" value={data.exercisesAttempted} accent="green" />
        <StatCard icon={TrendingUp} label="Moyenne aux quiz" value={data.quizzesTaken ? `${data.averageQuizScore} %` : '—'} hint={`${data.quizzesTaken} tentative(s) de quiz`} accent="amber" />
      </div>

      <div className="grid gap-8 xl:grid-cols-[1fr_22rem]">
        <section>
          <h2 className="mb-4 text-lg font-bold">Mes apprentissages</h2>
          {learning.length === 0 ? (
            <EmptyState icon={BookOpen} title="Aucun programme en cours" description="Demandez une inscription : les leçons s’ouvrent après validation par l’académie."
              action={<Link to="/curricula" className={buttonVariants()}>Parcourir les programmes</Link>} />
          ) : (
            <ul className="space-y-4">
              {learning.map((c) => (
                <li key={c.enrollmentId} className={cn(cardClasses, 'flex flex-col gap-4 p-4 sm:flex-row sm:items-center')}>
                  <div className="aspect-video w-full shrink-0 overflow-hidden rounded-xl sm:w-40">
                    <CurriculumThumbnail url={c.thumbnailUrl} title={c.title} id={c.curriculumId} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate font-semibold">{c.title}</h3>
                      <EnrollmentStatusBadge status={c.status} />
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <ProgressBar value={c.progressPercent} label={`Progression : ${c.title}`} />
                      <span className="w-12 text-right text-sm font-semibold text-slate-700">{c.progressPercent}%</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {c.completedLessons} / {c.totalLessons} leçons{c.nextLessonTitle ? ` · suivante : ${c.nextLessonTitle}` : ''}
                    </p>
                  </div>
                  <Link to={c.nextLessonId ? `/student/lessons/${c.nextLessonId}` : `/student/curricula/${c.curriculumId}`} className={cn(buttonVariants(), 'shrink-0')}>
                    <PlayCircle className="size-4" /> {c.status === 'COMPLETED' ? 'Revoir' : c.completedLessons === 0 ? 'Commencer' : 'Continuer'}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {pending.length > 0 && (
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-900"><Hourglass className="size-4" /> En attente de validation</p>
              <ul className="mt-2 list-inside list-disc text-sm text-amber-800">
                {pending.map((c) => <li key={c.enrollmentId}>{c.title}</li>)}
              </ul>
            </div>
          )}

          <div className="mt-10">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold"><ClipboardCheck className="size-5 text-brand-600" /> Derniers résultats</h2>
              <Link to="/student/results" className="link text-sm">Tous les résultats →</Link>
            </div>
            {data.recentResults.length === 0
              ? <p className="text-sm text-slate-500">Faites un exercice ou un quiz depuis une leçon.</p>
              : <ResultsTable results={data.recentResults} />}
          </div>
        </section>

        <aside className="space-y-8">
          <section className={cn(cardClasses, 'p-5')}>
            <h2 className="flex items-center gap-2 font-bold"><ActivityIcon className="size-4 text-brand-600" /> Activité récente</h2>
            {data.recentActivities.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">Votre activité apparaîtra ici.</p>
            ) : (
              <ol className="mt-4 space-y-4">
                {data.recentActivities.map((a, i) => {
                  const Icon = ACTIVITY_ICON[a.type];
                  return (
                    <li key={i} className="flex gap-3">
                      <Icon className="mt-0.5 size-4 shrink-0 text-violet-500" aria-hidden />
                      <div className="min-w-0">
                        <Link to={a.link} className="block truncate text-sm font-medium text-slate-800 hover:text-brand-700">{a.title}</Link>
                        <p className="flex items-center gap-1 text-xs text-slate-500"><Clock className="size-3" />{timeAgo(a.occurredAt)} · {a.description}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
          {data.unreadNotifications > 0 && (
            <Link to="/notifications" className={cn(cardClasses, 'block p-5 hover:border-brand-200')}>
              <p className="font-semibold">Vous avez {data.unreadNotifications} notification{data.unreadNotifications > 1 ? 's' : ''} non lue{data.unreadNotifications > 1 ? 's' : ''}</p>
              <p className="text-sm text-brand-600">Voir les notifications →</p>
            </Link>
          )}
        </aside>
      </div>

      {data.recommended.length > 0 && (
        <section>
          <h2 className="mb-4 text-lg font-bold">Autres programmes</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.recommended.map((c) => <CurriculumCard key={c.id} curriculum={c} />)}
          </div>
        </section>
      )}
    </div>
  );
}
