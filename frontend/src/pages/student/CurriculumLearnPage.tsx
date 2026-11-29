import { Link, useParams } from 'react-router-dom';
import { Layers, PlayCircle } from 'lucide-react';
import { useLearningCurriculum, usePublicExams } from '@/hooks/queries';
import { httpStatus } from '@/services/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { CurriculumOutlineView } from '@/components/CurriculumOutlineView';
import { EnrollmentStatusBadge } from '@/components/StatusBadges';
import { ExamList } from '@/components/ExamList';
import { Card } from '@/components/ui/card';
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
  const c = data.outline.curriculum;
  return (
    <div className="space-y-8">
      <PageHeader
        title={c.title}
        description={t('learn.masteredOf', { done: data.completedLessons, total: data.totalLessons })}
        actions={data.nextLessonId != null && (
          <Link to={`/student/lessons/${data.nextLessonId}`} className={buttonVariants()}>
            <PlayCircle className="size-4" /> {data.completedLessons === 0 ? t('common:buttons.start') : t('common:buttons.continue')}
          </Link>
        )}
      />
      <Card className="flex items-center gap-4 p-5">
        {data.enrollmentStatus && <EnrollmentStatusBadge status={data.enrollmentStatus} />}
        <ProgressBar value={data.progressPercent} label={t('learn.progress')} />
        <span className="shrink-0 text-end font-semibold whitespace-nowrap">{data.progressPercent}&nbsp;%</span>
      </Card>
      <CurriculumOutlineView semesters={data.outline.semesters} lessonLink={(lessonId) => `/student/lessons/${lessonId}`}
        chapterLink={(chapterId) => `/student/chapters/${chapterId}`}
        controlsLink={(s) => `/student/curricula/${id}/semesters/${s.id}/controls`} />
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{t('learn.exams')}</h2>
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
