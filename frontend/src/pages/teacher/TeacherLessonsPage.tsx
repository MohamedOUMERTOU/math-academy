import { Link } from 'react-router-dom';
import { BookOpenCheck, EyeOff } from 'lucide-react';
import { useTeacherLessons } from '@/hooks/queries';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { ContentStatusBadge } from '@/components/StatusBadges';
import { formatDate } from '@/utils/format';
import type { AssignedLesson } from '@/types';
import { Card } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function TeacherLessonsPage() {
  const { data, isLoading, error, refetch } = useTeacherLessons();
  return (
    <div>
      <PageHeader title="Mes leçons" description="Le programme est défini par l’académie. Vous rédigez le contenu des leçons qui vous sont attribuées." />
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && <AssignedLessonsTable lessons={data} />}
    </div>
  );
}

export function AssignedLessonsTable({ lessons }: { lessons: AssignedLesson[] }) {
  if (lessons.length === 0) {
    return <EmptyState icon={BookOpenCheck} title="Aucune leçon attribuée" description="Un administrateur vous attribuera des leçons." />;
  }
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
          <tr><th className="px-4 py-3">Leçon</th><th className="px-4 py-3">Publiée</th><th className="px-4 py-3">Version en cours</th><th className="px-4 py-3">Attribuée le</th><th className="px-4 py-3" /></tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {lessons.map((l) => (
            <tr key={l.lesson.lessonId}>
              <td className="px-4 py-3">
                <p className="font-medium text-slate-800">{l.lesson.lessonTitle}</p>
                <p className="text-xs text-slate-500">{l.lesson.curriculumTitle} · {l.lesson.categoryName} · {l.lesson.chapterTitle}</p>
                {!l.visibleToStudents && <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-400"><EyeOff className="size-3" /> Masquée aux élèves (inactive ou programme non publié)</p>}
              </td>
              <td className="px-4 py-3">{l.publishedVersion ? <span>v{l.publishedVersion} · {formatDate(l.publishedAt)}</span> : <span className="text-slate-400">—</span>}</td>
              <td className="px-4 py-3">{l.workingStatus ? <span className="inline-flex items-center gap-2">v{l.workingVersion} <ContentStatusBadge status={l.workingStatus} /></span> : <span className="text-slate-400">—</span>}</td>
              <td className="px-4 py-3 text-slate-500">{formatDate(l.assignedAt)}</td>
              <td className="px-4 py-3 text-right"><Link to={`/teacher/lessons/${l.lesson.lessonId}`} className={cn(buttonVariants({ variant: 'outline' }), 'px-3 py-1.5')}>Ouvrir</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
