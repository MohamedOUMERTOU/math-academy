import { Link, useParams } from 'react-router-dom';
import { PlayCircle } from 'lucide-react';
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

export function CurriculumLearnPage() {
  const id = Number(useParams().curriculumId);
  const { data, isLoading, error, refetch } = useLearningCurriculum(id);
  const exams = usePublicExams(id);
  if (isLoading) return <PageSpinner />;
  if (error || !data) {
    return httpStatus(error) === 403
      ? <ErrorState error={error} title="Inscription non validée" />
      : <ErrorState error={error} onRetry={() => refetch()} />;
  }
  const c = data.outline.curriculum;
  return (
    <div className="space-y-8">
      <PageHeader
        title={c.title}
        description={`${data.completedLessons} leçon(s) terminée(s) sur ${data.totalLessons}`}
        actions={data.nextLessonId != null && (
          <Link to={`/student/lessons/${data.nextLessonId}`} className={buttonVariants()}>
            <PlayCircle className="size-4" /> {data.completedLessons === 0 ? 'Commencer' : 'Continuer'}
          </Link>
        )}
      />
      <Card className="flex items-center gap-4 p-5">
        {data.enrollmentStatus && <EnrollmentStatusBadge status={data.enrollmentStatus} />}
        <ProgressBar value={data.progressPercent} label="Progression dans le programme" />
        <span className="shrink-0 text-right font-semibold whitespace-nowrap">{data.progressPercent}&nbsp;%</span>
      </Card>
      <CurriculumOutlineView categories={data.outline.categories} lessonLink={(lessonId) => `/student/lessons/${lessonId}`} />
      <section>
        <h2 className="mb-4 text-xl font-bold">Examens nationaux et régionaux</h2>
        <ExamList exams={exams.data ?? []} canOpen />
      </section>
    </div>
  );
}
