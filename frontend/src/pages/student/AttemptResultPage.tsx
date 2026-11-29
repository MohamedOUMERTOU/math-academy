import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { learningApi } from '@/services/learningApi';
import { AttemptResultView } from '@/components/AttemptResultView';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

/** Result of an exercise or quiz attempt ({@code kind} comes from the route). */
export function AttemptResultPage({ kind }: { kind: 'EXERCISE' | 'QUIZ' }) {
  const { t } = useTranslation(['student', 'common']);
  const id = Number(useParams().attemptId);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['student', 'attempt', kind, id],
    queryFn: () => (kind === 'QUIZ' ? learningApi.quizAttempt(id) : learningApi.exerciseAttempt(id)),
    retry: false,
  });
  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  return (
    <div className="mx-auto max-w-3xl">
      <Link to={`/student/chapters/${data.chapterId}?tab=quiz`} className={cn(buttonVariants({ variant: 'ghost' }), '-ms-3 mb-4 text-sm')}><ArrowLeft className="size-4 rtl:-scale-x-100" /> {t('attempt.backToChapter')}</Link>
      <PageHeader
        title={data.itemTitle}
        description={kind === 'QUIZ' ? t('attempt.quizResult') : t('attempt.exerciseCorrection')}
        actions={
          <Link to={kind === 'QUIZ' ? `/student/quizzes/${data.itemId}` : `/student/exercises/${data.itemId}`} className={buttonVariants({ variant: 'outline' })}>
            {t('attempt.retry')}
          </Link>
        }
      />
      <AttemptResultView result={data} />
    </div>
  );
}
