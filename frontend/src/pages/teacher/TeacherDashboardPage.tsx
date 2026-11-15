import { BookOpenCheck, ClipboardCheck, FilePen, Hourglass, MessageCircleQuestion, MessageSquareWarning } from 'lucide-react';
import { useTeacherDashboard, useTeacherQuestions } from '@/hooks/queries';
import { DashboardBand, TodoList, type TodoItem } from '@/components/DashboardParts';
import { StatCard } from '@/components/ui/StatCard';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { AssignedLessonsTable } from './TeacherLessonsPage';
import { useTranslation } from 'react-i18next';

export function TeacherDashboardPage() {
  const { t } = useTranslation(['teacher', 'common']);
  const { data, isLoading, error, refetch } = useTeacherDashboard();
  const questions = useTeacherQuestions();
  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const waiting = (questions.data ?? []).filter((q) => !q.answered).length;
  const todo = [
    data.pendingCorrections > 0 && { to: '/teacher/corrections', icon: ClipboardCheck, tone: 'bg-emerald-50 text-emerald-700', title: t('dashboard.copiesToGrade', { count: data.pendingCorrections }), sub: t('dashboard.openCorrections') },
    waiting > 0 && { to: '/teacher/questions', icon: MessageCircleQuestion, tone: 'bg-brand-50 text-brand-700', title: t('dashboard.questionsWaiting', { count: waiting }), sub: t('dashboard.openQuestions') },
    data.rejectedLessons > 0 && { to: '/teacher/lessons', icon: MessageSquareWarning, tone: 'bg-red-50 text-red-700', title: t('dashboard.rejected', { count: data.rejectedLessons }), sub: t('dashboard.openLessons') },
  ].filter(Boolean) as TodoItem[];

  return (
    <div className="space-y-10">
      <DashboardBand title={t('dashboard.title')} description={t('dashboard.subtitle')} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={BookOpenCheck} label={t('dashboard.assigned')} value={data.assignedLessons} hint={t('dashboard.published', { count: data.publishedLessons })} accent="blue" />
        <StatCard icon={FilePen} label={t('dashboard.drafts')} value={data.draftLessons} hint={t('dashboard.empty', { count: data.emptyLessons })} accent="violet" />
        <StatCard icon={Hourglass} label={t('dashboard.inReview')} value={data.pendingLessons} accent="amber" />
        <StatCard icon={ClipboardCheck} label={t('dashboard.toGrade')} value={data.pendingCorrections} accent="green" />
      </div>
      <TodoList title={t('dashboard.todo')} empty={t('dashboard.allClear')} items={todo} />
      <section>
        <h2 className="mb-4 text-lg font-bold">{t('dashboard.myLessons')}</h2>
        <AssignedLessonsTable lessons={data.lessons} />
      </section>
    </div>
  );
}
