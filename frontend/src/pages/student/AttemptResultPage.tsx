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

/** Result of an exercise or quiz attempt ({@code kind} comes from the route). */
export function AttemptResultPage({ kind }: { kind: 'EXERCISE' | 'QUIZ' }) {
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
      <Link to={`/student/lessons/${data.lessonId}`} className={cn(buttonVariants({ variant: 'ghost' }), '-ml-3 mb-4 text-sm')}><ArrowLeft className="size-4" /> Retour à la leçon</Link>
      <PageHeader
        title={data.itemTitle}
        description={kind === 'QUIZ' ? 'Résultat du quiz' : 'Correction de l’exercice'}
        actions={
          <Link to={kind === 'QUIZ' ? `/student/quizzes/${data.itemId}` : `/student/exercises/${data.itemId}`} className={buttonVariants({ variant: 'outline' })}>
            Recommencer
          </Link>
        }
      />
      <AttemptResultView result={data} />
    </div>
  );
}
