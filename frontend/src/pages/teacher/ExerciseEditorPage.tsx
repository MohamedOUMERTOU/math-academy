import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BarChart3, Pencil, Save } from 'lucide-react';
import { qk, useTeacherChapter } from '@/hooks/queries';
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
import { AssessmentStatsPanel } from '@/components/AssessmentStatsPanel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { difficultyLabel } from '@/utils/format';
import { useTranslation } from 'react-i18next';

/** Create (exerciseId = "new") or edit an exercise of an assigned lesson. Saving always leaves it as a draft. */
export function ExerciseEditorPage() {
  const params = useParams();
  const chapterId = Number(params.chapterId);
  const isNew = params.exerciseId === 'new';
  const exerciseId = Number(params.exerciseId);
  const [search, setSearch] = useSearchParams();
  const tab = !isNew && search.get('onglet') === 'resultats' ? 'resultats' : 'contenu';
  const { data, isLoading, error, refetch } = useTeacherChapter(chapterId);
  const [form, setForm] = useState<ExerciseRequest>({ title: '', instructions: '', difficulty: 'MEDIUM', questions: [emptyQuestion()] });
  const [loaded, setLoaded] = useState(isNew);
  const toast = useToast();
  const { t } = useTranslation(['teacher', 'common']);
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
    mutationFn: () => (isNew ? teacherApi.createExercise(chapterId, form) : teacherApi.updateExercise(exerciseId, form)),
    onSuccess: () => {
      toast.success(t('editor.exerciseSaved'));
      void queryClient.invalidateQueries({ queryKey: qk.teacherChapter(chapterId) });
      navigate(`/teacher/chapters/${chapterId}`);
    },
  });

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!loaded) return <ErrorState error={null} title={t('editor.exerciseNotFound')} />;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to={`/teacher/chapters/${chapterId}`} className={cn(buttonVariants({ variant: 'ghost' }), '-ms-3 text-sm')}><ArrowLeft className="size-4 rtl:-scale-x-100" /> {data.chapter.chapterTitle}</Link>
      <PageHeader title={isNew ? t('editor.newExercise') : t('editor.editExercise')} description={t('editor.exerciseHint')} />
      {isNew ? (
          <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
            <Card className="grid gap-4 p-6 sm:grid-cols-[minmax(0,1fr)_12rem]">
              <TextField label={t('common:labels.title')} required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <SelectField label={t('common:labels.difficulty')} value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as ExerciseDifficulty })}>
                <option value="EASY">{difficultyLabel('EASY')}</option><option value="MEDIUM">{difficultyLabel('MEDIUM')}</option><option value="HARD">{difficultyLabel('HARD')}</option>
              </SelectField>
              <div className="sm:col-span-2">
                <TextAreaField label={t('editor.instructions')} rows={2} value={form.instructions ?? ''}
                  onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
              </div>
            </Card>
            <QuestionEditor allowText hints value={form.questions} onChange={(questions) => setForm({ ...form, questions })} />
            <InlineError message={save.error ? errorMessage(save.error) : null} />
            <Button type="submit" disabled={save.isPending}><Save className="size-4" /> {save.isPending ? t('common:buttons.saving') : t('workspace.saveDraft')}</Button>
          </form>
      ) : (
        <Tabs value={tab} onValueChange={(v) => setSearch(v === 'resultats' ? { onglet: 'resultats' } : {}, { replace: true })}>
          <TabsList className="mb-6">
            <TabsTrigger value="contenu"><Pencil /> {t('editor.tabContent')}</TabsTrigger>
            <TabsTrigger value="resultats"><BarChart3 /> {t('editor.tabResults')}</TabsTrigger>
          </TabsList>
          <TabsContent value="contenu">
              <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
                <Card className="grid gap-4 p-6 sm:grid-cols-[minmax(0,1fr)_12rem]">
                  <TextField label={t('common:labels.title')} required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                  <SelectField label={t('common:labels.difficulty')} value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value as ExerciseDifficulty })}>
                    <option value="EASY">{difficultyLabel('EASY')}</option><option value="MEDIUM">{difficultyLabel('MEDIUM')}</option><option value="HARD">{difficultyLabel('HARD')}</option>
                  </SelectField>
                  <div className="sm:col-span-2">
                    <TextAreaField label={t('editor.instructions')} rows={2} value={form.instructions ?? ''}
                      onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
                  </div>
                </Card>
                <QuestionEditor allowText hints value={form.questions} onChange={(questions) => setForm({ ...form, questions })} />
                <InlineError message={save.error ? errorMessage(save.error) : null} />
                <Button type="submit" disabled={save.isPending}><Save className="size-4" /> {save.isPending ? t('common:buttons.saving') : t('workspace.saveDraft')}</Button>
              </form>
          </TabsContent>
          <TabsContent value="resultats"><AssessmentStatsPanel kind="exercises" id={exerciseId} /></TabsContent>
        </Tabs>
      )}
    </div>
  );
}
