import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save } from 'lucide-react';
import { qk, useWorkspace } from '@/hooks/queries';
import { teacherApi } from '@/services/teacherApi';
import { errorMessage } from '@/services/api';
import { emptyQuestion, QuestionEditor, toQuestionInput } from '@/components/QuestionEditor';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState, InlineError } from '@/components/ui/ErrorState';
import { SelectField, TextAreaField, TextField } from '@/components/ui/FormField';
import { useToast } from '@/components/ui/Toast';
import type { ExerciseDifficulty, ExerciseRequest } from '@/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/** Create (exerciseId = "new") or edit an exercise of an assigned lesson. Saving always leaves it as a draft. */
export function ExerciseEditorPage() {
  const params = useParams();
  const lessonId = Number(params.lessonId);
  const isNew = params.exerciseId === 'new';
  const exerciseId = Number(params.exerciseId);
  const { data, isLoading, error, refetch } = useWorkspace(lessonId);
  const [form, setForm] = useState<ExerciseRequest>({ title: '', instructions: '', difficulty: 'MEDIUM', questions: [emptyQuestion()] });
  const [loaded, setLoaded] = useState(isNew);
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (loaded || !data) return;
    const existing = data.exercises.find((e) => e.id === exerciseId);
    if (existing) {
      setForm({ title: existing.title, instructions: existing.instructions ?? '', difficulty: existing.difficulty,
        questions: existing.questions.map(toQuestionInput) });
      setLoaded(true);
    }
  }, [data, exerciseId, loaded]);

  const save = useMutation({
    mutationFn: () => (isNew ? teacherApi.createExercise(lessonId, form) : teacherApi.updateExercise(exerciseId, form)),
    onSuccess: () => {
      toast.success('Exercice enregistré en brouillon');
      void queryClient.invalidateQueries({ queryKey: qk.workspace(lessonId) });
      navigate(`/teacher/lessons/${lessonId}`);
    },
  });

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!loaded) return <ErrorState error={null} title="Exercice introuvable" />;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to={`/teacher/lessons/${lessonId}`} className={cn(buttonVariants({ variant: 'ghost' }), '-ml-3 text-sm')}><ArrowLeft className="size-4" /> {data.lesson.lessonTitle}</Link>
      <PageHeader title={isNew ? 'Nouvel exercice' : 'Modifier l’exercice'} description="Les réponses à choix, numériques et les expressions sont corrigées automatiquement ; les réponses rédigées sont corrigées par vous." />
      <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Card className="grid gap-4 p-6 sm:grid-cols-[1fr_12rem]">
          <TextField label="Titre" required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <SelectField label="Difficulté" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as ExerciseDifficulty })}>
            <option value="EASY">Facile</option><option value="MEDIUM">Moyen</option><option value="HARD">Difficile</option>
          </SelectField>
          <div className="sm:col-span-2">
            <TextAreaField label="Consigne (facultative, Markdown)" rows={2} value={form.instructions ?? ''}
              onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
          </div>
        </Card>
        <QuestionEditor allowText value={form.questions} onChange={(questions) => setForm({ ...form, questions })} />
        <InlineError message={save.error ? errorMessage(save.error) : null} />
        <Button type="submit" disabled={save.isPending}><Save className="size-4" /> {save.isPending ? 'Enregistrement…' : 'Enregistrer le brouillon'}</Button>
      </form>
    </div>
  );
}
