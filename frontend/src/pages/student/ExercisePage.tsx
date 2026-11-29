import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Send } from 'lucide-react';
import { useStudentExercise } from '@/hooks/queries';
import { learningApi } from '@/services/learningApi';
import { errorMessage } from '@/services/api';
import { useAuth } from '@/auth/AuthContext';
import { AnswerField } from '@/components/AnswerField';
import { Markdown } from '@/components/Markdown';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { ResultsTable } from './StudentResultsPage';
import { difficultyLabel, DIFFICULTY_TONE } from '@/utils/format';
import type { AnswerInput } from '@/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

export function ExercisePage() {
  const { t } = useTranslation(['student', 'common']);
  const id = Number(useParams().exerciseId);
  const { data, isLoading, error, refetch } = useStudentExercise(id);
  const { hasRole } = useAuth();
  const [answers, setAnswers] = useState<Record<number, AnswerInput>>({});
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const submit = useMutation({
    mutationFn: () => learningApi.submitExercise(id, Object.values(answers)),
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: ['student'] });
      navigate(`/student/exercise-attempts/${r.id}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to={`/student/chapters/${data.chapterId}?tab=quiz`} className={cn(buttonVariants({ variant: 'ghost' }), '-ms-3 text-sm')}><ArrowLeft className="size-4 rtl:-scale-x-100" /> {data.chapterTitle}</Link>
      <PageHeader title={data.title} actions={<Badge variant={DIFFICULTY_TONE[data.difficulty]}>{difficultyLabel(data.difficulty)}</Badge>} />
      {data.instructions && <Card className="p-5"><Markdown compact>{data.instructions}</Markdown></Card>}
      <form
        className="space-y-4"
        onSubmit={(e) => { e.preventDefault(); submit.mutate(); }}
      >
        {data.questions.map((q, i) => (
          <AnswerField key={q.id} index={i} question={q} value={answers[q.id] ?? { questionId: q.id }}
            onChange={(a) => setAnswers((all) => ({ ...all, [q.id]: a }))} />
        ))}
        {hasRole('STUDENT') ? (
          <Button type="submit" disabled={submit.isPending}>
            <Send className="size-4" /> {submit.isPending ? t('common:buttons.sending') : t('exercise.submit')}
          </Button>
        ) : <p className="text-sm text-slate-500">{t('exercise.previewOnly')}</p>}
      </form>
      {data.attempts.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">{t('exercise.previousAttempts')}</h2>
          <ResultsTable results={data.attempts} />
        </section>
      )}
    </div>
  );
}
