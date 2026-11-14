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
import type { AnswerVisibility, QuizRequest } from '@/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/** Create (quizId = "new") or edit a quiz. Quizzes are scored automatically, so open questions are not offered. */
export function QuizEditorPage() {
  const params = useParams();
  const lessonId = Number(params.lessonId);
  const isNew = params.quizId === 'new';
  const quizId = Number(params.quizId);
  const { data, isLoading, error, refetch } = useWorkspace(lessonId);
  const [form, setForm] = useState<QuizRequest>({
    title: '', description: '', timeLimitMinutes: 15, maxAttempts: 2, passingScorePct: 50, showAnswers: 'AFTER_SUBMIT',
    shuffleQuestions: false, questions: [emptyQuestion()],
  });
  const [loaded, setLoaded] = useState(isNew);
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (loaded || !data) return;
    const q = data.quizzes.find((x) => x.id === quizId);
    if (q) {
      setForm({ title: q.title, description: q.description ?? '', timeLimitMinutes: q.timeLimitMinutes, maxAttempts: q.maxAttempts,
        passingScorePct: q.passingScorePct, showAnswers: q.showAnswers, shuffleQuestions: q.shuffleQuestions,
        questions: q.questions.map(toQuestionInput) });
      setLoaded(true);
    }
  }, [data, quizId, loaded]);

  const save = useMutation({
    mutationFn: () => (isNew ? teacherApi.createQuiz(lessonId, form) : teacherApi.updateQuiz(quizId, form)),
    onSuccess: () => {
      toast.success('Quiz enregistré en brouillon');
      void queryClient.invalidateQueries({ queryKey: qk.workspace(lessonId) });
      navigate(`/teacher/lessons/${lessonId}`);
    },
  });

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!loaded) return <ErrorState error={null} title="Quiz introuvable" />;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to={`/teacher/lessons/${lessonId}`} className={cn(buttonVariants({ variant: 'ghost' }), '-ml-3 text-sm')}><ArrowLeft className="size-4" /> {data.lesson.lessonTitle}</Link>
      <PageHeader title={isNew ? 'Nouveau quiz' : 'Modifier le quiz'} description="Chronométré et noté automatiquement." />
      <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Card className="grid gap-4 p-6 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <TextField label="Titre" required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <TextAreaField label="Description (facultative)" rows={2} value={form.description ?? ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <TextField label="Durée (minutes, vide = illimitée)" type="number" min={1} max={300} value={form.timeLimitMinutes ?? ''}
            onChange={(e) => setForm({ ...form, timeLimitMinutes: e.target.value === '' ? null : Number(e.target.value) })} />
          <TextField label="Tentatives autorisées" type="number" min={1} max={20} value={form.maxAttempts}
            onChange={(e) => setForm({ ...form, maxAttempts: Number(e.target.value) })} />
          <TextField label="Note de réussite (%)" type="number" min={0} max={100} value={form.passingScorePct}
            onChange={(e) => setForm({ ...form, passingScorePct: Number(e.target.value) })} />
          <SelectField label="Afficher les bonnes réponses" value={form.showAnswers} onChange={(e) => setForm({ ...form, showAnswers: e.target.value as AnswerVisibility })}>
            <option value="AFTER_SUBMIT">Après chaque tentative</option>
            <option value="AFTER_LAST_ATTEMPT">Après la dernière tentative</option>
            <option value="NEVER">Jamais (note seulement)</option>
          </SelectField>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" className="size-4 accent-brand-600" checked={form.shuffleQuestions}
              onChange={(e) => setForm({ ...form, shuffleQuestions: e.target.checked })} />
            Mélanger les questions à chaque tentative
          </label>
        </Card>
        <QuestionEditor allowText={false} value={form.questions} onChange={(questions) => setForm({ ...form, questions })} />
        <InlineError message={save.error ? errorMessage(save.error) : null} />
        <Button type="submit" disabled={save.isPending}><Save className="size-4" /> {save.isPending ? 'Enregistrement…' : 'Enregistrer le brouillon'}</Button>
      </form>
    </div>
  );
}
