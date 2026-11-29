import { Link } from 'react-router-dom';
import { BookOpenCheck, ClipboardCheck, EyeOff } from 'lucide-react';
import { useAssignedCurricula } from '@/hooks/queries';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { ContentStatusBadge } from '@/components/StatusBadges';
import { CurriculumOutlineView } from '@/components/CurriculumOutlineView';
import { formatDate } from '@/utils/format';
import type { AssignedLesson } from '@/types';
import { Card, cardClasses } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

/** The programmes assigned to the teacher: each one's tree, with a link to every chapter and lesson. */
export function TeacherLessonsPage() {
  const { t } = useTranslation(['teacher', 'common']);
  const { data, isLoading, error, refetch } = useAssignedCurricula();
  return (
    <div className="space-y-8">
      <PageHeader title={t('programmes.title')} description={t('programmes.subtitle')}
        actions={<Link to="/teacher/exams" className={buttonVariants({ variant: 'outline' })}><ClipboardCheck className="size-4" /> {t('programmes.examsAndControls')}</Link>} />
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.length === 0 && <EmptyState icon={BookOpenCheck} title={t('programmes.empty')} description={t('programmes.emptyHint')} />}
      {data?.map((a) => (
        <section key={a.curriculum.id} className={cn(cardClasses, 'p-6')}>
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 dir="auto" className="text-xl font-extrabold rtl:text-right">{a.curriculum.title}</h2>
            <p className="text-sm text-slate-500">{t('programmes.assignedOn', { date: formatDate(a.assignedAt) })}</p>
          </div>
          <CurriculumOutlineView semesters={a.outline.semesters}
            chapterLink={(chapterId) => `/teacher/chapters/${chapterId}`}
            lessonLink={(lessonId) => `/teacher/lessons/${lessonId}`}
            controlsLink={() => '/teacher/exams'}
            addControlLink={(s) => `/teacher/exams?new=control&curriculum=${a.curriculum.id}&semester=${s.number}`} />
        </section>
      ))}
    </div>
  );
}

/** The teacher's lessons with the state of their content (dashboard). */
export function AssignedLessonsTable({ lessons }: { lessons: AssignedLesson[] }) {
  const { t } = useTranslation(['teacher', 'common']);
  if (lessons.length === 0) {
    return <EmptyState icon={BookOpenCheck} title={t('lessons.empty')} description={t('lessons.emptyHint')} />;
  }
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-start text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
          <tr><th className="px-4 py-3">{t('lessons.lesson')}</th><th className="px-4 py-3">{t('lessons.published')}</th><th className="px-4 py-3">{t('lessons.working')}</th><th className="px-4 py-3" /></tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {lessons.map((l) => (
            <tr key={l.lesson.lessonId}>
              <td className="px-4 py-3">
                <p className="font-medium text-slate-800">{l.lesson.lessonTitle}</p>
                <p className="text-xs text-slate-500">
                  {l.lesson.curriculumTitle} · {t('common:outline.semester', { number: l.lesson.semesterNumber })} · {l.lesson.chapterTitle} · {l.lesson.courseTitle}
                </p>
                {!l.visibleToStudents && <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-400"><EyeOff className="size-3" /> {t('lessons.hidden')}</p>}
              </td>
              <td className="px-4 py-3">{l.publishedVersion ? <span>v{l.publishedVersion} · {formatDate(l.publishedAt)}</span> : <span className="text-slate-400">—</span>}</td>
              <td className="px-4 py-3">{l.workingStatus ? <span className="inline-flex items-center gap-2">v{l.workingVersion} <ContentStatusBadge status={l.workingStatus} /></span> : <span className="text-slate-400">—</span>}</td>
              <td className="px-4 py-3 text-end"><Link to={`/teacher/lessons/${l.lesson.lessonId}`} className={cn(buttonVariants({ variant: 'outline' }), 'px-3 py-1.5')}>{t('common:buttons.open')}</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
