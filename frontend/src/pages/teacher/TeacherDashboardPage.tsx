import { Link } from 'react-router-dom';
import { BookOpenCheck, ClipboardCheck, FilePen, Hourglass, MessageSquareWarning } from 'lucide-react';
import { useTeacherDashboard } from '@/hooks/queries';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { AssignedLessonsTable } from './TeacherLessonsPage';
import { Card, cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function TeacherDashboardPage() {
  const { data, isLoading, error, refetch } = useTeacherDashboard();
  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <div className="space-y-10">
      <PageHeader title="Espace enseignant" description="Les leçons que l’académie vous a attribuées et ce qui demande votre attention." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={BookOpenCheck} label="Leçons attribuées" value={data.assignedLessons} hint={`${data.publishedLessons} publiée(s)`} accent="blue" />
        <StatCard icon={FilePen} label="Brouillons" value={data.draftLessons} hint={`${data.emptyLessons} leçon(s) sans contenu`} accent="violet" />
        <StatCard icon={Hourglass} label="En validation" value={data.pendingLessons} accent="amber" />
        <StatCard icon={ClipboardCheck} label="Réponses à corriger" value={data.pendingCorrections} accent="green" />
      </div>
      {(data.rejectedLessons > 0 || data.pendingCorrections > 0) && (
        <div className="grid gap-4 md:grid-cols-2">
          {data.rejectedLessons > 0 && (
            <Card className="flex items-center gap-4 border-red-200 bg-red-50/50 p-5">
              <MessageSquareWarning className="size-6 text-red-600" />
              <p className="font-semibold">{data.rejectedLessons} leçon(s) à modifier à la demande de l’académie</p>
            </Card>
          )}
          {data.pendingCorrections > 0 && (
            <Link to="/teacher/corrections" className={cn(cardClasses, 'flex items-center gap-4 border-emerald-200 bg-emerald-50/50 p-5 hover:bg-emerald-50')}>
              <ClipboardCheck className="size-6 text-emerald-600" />
              <div><p className="font-semibold">{data.pendingCorrections} copie(s) d’exercice à corriger</p><p className="text-sm text-emerald-800">Ouvrir les corrections →</p></div>
            </Link>
          )}
        </div>
      )}
      <section>
        <h2 className="mb-4 text-lg font-bold">Mes leçons</h2>
        <AssignedLessonsTable lessons={data.lessons} />
      </section>
    </div>
  );
}
