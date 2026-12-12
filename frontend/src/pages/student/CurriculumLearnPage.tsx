import { Link, useParams } from 'react-router-dom';
import { Layers } from 'lucide-react';
import { useLearningCurriculum, usePublicExams } from '@/hooks/queries';
import { httpStatus } from '@/services/api';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { ParcoursView } from '@/components/ParcoursView';
import { ExamList } from '@/components/ExamList';
import { buttonVariants } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';

export function CurriculumLearnPage() {
  const { t } = useTranslation(['student', 'common']);
  const id = Number(useParams().curriculumId);
  const { data, isLoading, error, refetch } = useLearningCurriculum(id);
  const exams = usePublicExams(id);
  if (isLoading) return <PageSpinner />;
  if (error || !data) {
    return httpStatus(error) === 403
      ? <ErrorState error={error} title={t('learn.notApproved')} />
      : <ErrorState error={error} onRetry={() => refetch()} />;
  }
  return (
    <div className="space-y-10">
      <ParcoursView data={data} curriculumId={id} />
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold text-ink-950">{t('learn.exams')}</h2>
          {(exams.data ?? []).some((e) => e.exerciseCount > 0) && (
            <Link to={`/student/curricula/${id}/exam-exercises`} className={buttonVariants({ variant: 'outline' })}>
              <Layers className="size-4" /> {t('revision.link')}
            </Link>
          )}
        </div>
        <ExamList exams={exams.data ?? []} canOpen />
      </section>
    </div>
  );
}
