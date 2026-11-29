import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLearningCurriculum, useSemesterControls } from '@/hooks/queries';
import { useAuth } from '@/auth/AuthContext';
import { ExamList } from '@/components/ExamList';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { buttonVariants } from '@/components/ui/button';

/** The contrôles of one semester of a programme: paper and solution of each. */
export function ControlsPage() {
  const params = useParams();
  const curriculumId = Number(params.curriculumId);
  const semesterId = Number(params.semesterId);
  const { t } = useTranslation(['student', 'common']);
  const { hasRole } = useAuth();
  const curriculum = useLearningCurriculum(curriculumId);
  const { data, isLoading, error, refetch } = useSemesterControls(semesterId);
  if (isLoading || curriculum.isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  const semester = curriculum.data?.outline.semesters.find((s) => s.id === semesterId);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('controls.title', { number: semester?.number ?? '' })}
        description={curriculum.data?.outline.curriculum.title}
        actions={(
          <Link to={`/student/curricula/${curriculumId}`} className={buttonVariants({ variant: 'outline' })}>
            <ArrowLeft className="size-4 rtl:-scale-x-100" /> {t('controls.back')}
          </Link>
        )}
      />
      <p className="text-sm text-slate-600">{t('controls.hint')}</p>
      <ExamList exams={data} canOpen={hasRole('STUDENT')} />
    </div>
  );
}
