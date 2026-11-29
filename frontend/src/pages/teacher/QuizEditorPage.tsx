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
import type { AnswerVisibility, QuizRequest } from '@/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { AssessmentStatsPanel } from '@/components/AssessmentStatsPanel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTranslation } from 'react-i18next';

/** Create (quizId = "new") or edit a quiz. Quizzes are scored automatically, so open questions are not offered. */
export function QuizEditorPage() {
  const params = useParams();
  const chapterId = Number(params.chapterId);
  const isNew = params.quizId === 'new';
  const quizId = Number(params.quizId);
  const [search, setSearch] = useSearchParams();
  const tab = !isNew && search.get('onglet') === 'resultats' ? 'resultats' : 'contenu';
  const { data, isLoading, error, refetch } = useTeacherChapter(chapterId);
  const [form, setForm] = useState<QuizRequest>({
    title: '', description: '', timeLimitMinutes: 15, maxAttempts: 2, passingScorePct: 50, showAnswers: 'AFTER_SUBMIT',
    shuffleQuestions: false, questions: [emptyQuestion()],
  });
  const [loaded, setLoaded] = useState(isNew);
  const toast = useToast();
  const { t } = useTranslation(['teacher', 'common']);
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
    mutationFn: () => (isNew ? teacherApi.createQuiz(chapterId, form) : teacherApi.updateQuiz(quizId, form)),
    onSuccess: () => {
      toast.success(t('editor.quizSaved'));
      void queryClient.invalidateQueries({ queryKey: qk.teacherChapter(chapterId) });
      navigate(`/teacher/chapters/${chapterId}`);
    },
  });

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!loaded) return <ErrorState error={null} title={t('editor.quizNotFound')} />;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to={`/teacher/chapters/${chapterId}`} className={cn(buttonVariants({ variant: 'ghost' }), '-ms-3 text-sm')}><ArrowLeft className="size-4 rtl:-scale-x-100" /> {data.chapter.chapterTitle}</Link>
      <PageHeader title={isNew ? t('editor.newQuiz') : t('editor.editQuiz')} description={t('editor.quizHint')} />
      {isNew ? (
          <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
            <Card className="grid gap-4 p-6 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <TextField label={t('common:labels.title')} required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <TextAreaField label={t('editor.quizDescription')} rows={2} value={form.description ?? ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <TextField label={t('editor.duration')} type="number" min={1} max={300} value={form.timeLimitMinutes ?? ''}
                onChange={(e) => setForm({ ...form, timeLimitMinutes: e.target.value === '' ? null : Number(e.target.value) })} />
              <TextField label={t('editor.attempts')} type="number" min={1} max={20} value={form.maxAttempts}
                onChange={(e) => setForm({ ...form, maxAttempts: Number(e.target.value) })} />
              <TextField label={t('editor.passMark')} type="number" min={0} max={100} value={form.passingScorePct}
                onChange={(e) => setForm({ ...form, passingScorePct: Number(e.target.value) })} />
              <SelectField label={t('editor.showAnswers')} value={form.showAnswers} onChange={(e) => setForm({ ...form, showAnswers: e.target.value as AnswerVisibility })}>
                <option value="AFTER_SUBMIT">{t('editor.afterSubmit')}</option>
                <option value="AFTER_LAST_ATTEMPT">{t('editor.afterLast')}</option>
                <option value="NEVER">{t('editor.never')}</option>
              </SelectField>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" className="size-4 accent-brand-600" checked={form.shuffleQuestions}
                  onChange={(e) => setForm({ ...form, shuffleQuestions: e.target.checked })} />
                {t('editor.shuffle')}
              </label>
            </Card>
            <QuestionEditor allowText={false} value={form.questions} onChange={(questions) => setForm({ ...form, questions })} />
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
                <Card className="grid gap-4 p-6 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <TextField label={t('common:labels.title')} required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <TextAreaField label={t('editor.quizDescription')} rows={2} value={form.description ?? ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                  </div>
                  <TextField label={t('editor.duration')} type="number" min={1} max={300} value={form.timeLimitMinutes ?? ''}
                    onChange={(e) => setForm({ ...form, timeLimitMinutes: e.target.value === '' ? null : Number(e.target.value) })} />
                  <TextField label={t('editor.attempts')} type="number" min={1} max={20} value={form.maxAttempts}
                    onChange={(e) => setForm({ ...form, maxAttempts: Number(e.target.value) })} />
                  <TextField label={t('editor.passMark')} type="number" min={0} max={100} value={form.passingScorePct}
                    onChange={(e) => setForm({ ...form, passingScorePct: Number(e.target.value) })} />
                  <SelectField label={t('editor.showAnswers')} value={form.showAnswers} onChange={(e) => setForm({ ...form, showAnswers: e.target.value as AnswerVisibility })}>
                    <option value="AFTER_SUBMIT">{t('editor.afterSubmit')}</option>
                    <option value="AFTER_LAST_ATTEMPT">{t('editor.afterLast')}</option>
                    <option value="NEVER">{t('editor.never')}</option>
                  </SelectField>
                  <label className="flex items-center gap-2 text-sm sm:col-span-2">
                    <input type="checkbox" className="size-4 accent-brand-600" checked={form.shuffleQuestions}
                      onChange={(e) => setForm({ ...form, shuffleQuestions: e.target.checked })} />
                    {t('editor.shuffle')}
                  </label>
                </Card>
                <QuestionEditor allowText={false} value={form.questions} onChange={(questions) => setForm({ ...form, questions })} />
                <InlineError message={save.error ? errorMessage(save.error) : null} />
                <Button type="submit" disabled={save.isPending}><Save className="size-4" /> {save.isPending ? t('common:buttons.saving') : t('workspace.saveDraft')}</Button>
              </form>
          </TabsContent>
          <TabsContent value="resultats"><AssessmentStatsPanel kind="quizzes" id={quizId} /></TabsContent>
        </Tabs>
      )}
    </div>
  );
}
