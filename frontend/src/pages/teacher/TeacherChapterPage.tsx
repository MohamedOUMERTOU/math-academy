import { useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BarChart3, BookOpen, Dumbbell, EyeOff, FileText, Lightbulb, Pencil, Plus, Send, Timer, Trash2, Undo2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { qk, useTeacherChapter } from '@/hooks/queries';
import { teacherApi } from '@/services/teacherApi';
import { errorMessage } from '@/services/api';
import type { AssignedLesson, Exercise, Quiz } from '@/types';
import { SeriesEditor } from '@/components/SeriesEditor';
import { ChapterTipsEditor } from '@/components/ChapterTipsEditor';
import { ContentStatusBadge } from '@/components/StatusBadges';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button, buttonVariants } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { countLabel, difficultyLabel, DIFFICULTY_TONE, formatDuration } from '@/utils/format';
import { cn } from '@/lib/utils';

const TABS = ['lecons', 'quiz', 'exercices', 'series', 'astuces'] as const;
type Tab = (typeof TABS)[number];

/** Everything the programme's teacher writes for one chapter: lessons (by course), quizzes, exercises, series and tips. */
export function TeacherChapterPage() {
  const chapterId = Number(useParams().chapterId);
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.includes(params.get('tab') as Tab) ? (params.get('tab') as Tab) : 'lecons';
  const { data, isLoading, error, refetch } = useTeacherChapter(chapterId);
  const { t } = useTranslation(['teacher', 'common']);
  const toast = useToast();
  const queryClient = useQueryClient();
  const [toDelete, setToDelete] = useState<{ kind: 'exercise' | 'quiz'; id: number; title: string } | null>(null);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: qk.teacherChapter(chapterId) });
    void queryClient.invalidateQueries({ queryKey: qk.assignedCurricula });
    void queryClient.invalidateQueries({ queryKey: qk.teacherDashboard });
  };
  const onError = (e: unknown) => toast.error(errorMessage(e));
  const remove = useMutation({
    mutationFn: async (x: { kind: 'exercise' | 'quiz'; id: number }) => {
      if (x.kind === 'exercise') await teacherApi.deleteExercise(x.id);
      else await teacherApi.deleteQuiz(x.id);
    },
    onSuccess: () => { toast.success(t('workspace.deleted')); refresh(); },
    onError,
    onSettled: () => setToDelete(null),
  });
  const itemAction = useMutation({
    mutationFn: ({ kind, id, action }: { kind: 'exercise' | 'quiz'; id: number; action: 'submit' | 'withdraw' }): Promise<Exercise | Quiz> =>
      kind === 'exercise'
        ? (action === 'submit' ? teacherApi.submitExercise(id) : teacherApi.withdrawExercise(id))
        : (action === 'submit' ? teacherApi.submitQuiz(id) : teacherApi.withdrawQuiz(id)),
    onSuccess: (item) => { toast.success(item.status === 'PUBLISHED' ? t('workspace.published') : item.status === 'PENDING' ? t('workspace.submitted') : t('workspace.backToDraft')); refresh(); },
    onError,
  });

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  const c = data.chapter;
  const submitLabel = data.approvalRequired ? t('workspace.submitForReview') : t('workspace.publish');
  const byCourse = groupByCourse(data.lessons);

  return (
    <div className="space-y-6">
      <Link to="/teacher/lessons" className={cn(buttonVariants({ variant: 'ghost' }), '-ms-3 text-sm')}>
        <ArrowLeft className="size-4 rtl:-scale-x-100" /> {t('programmes.title')}
      </Link>
      <PageHeader title={c.chapterTitle ?? ''}
        description={`${c.curriculumTitle} · ${t('common:outline.semester', { number: c.semesterNumber })}`} />
      {data.description && <p dir="auto" className="-mt-2 max-w-3xl text-slate-600 rtl:text-right">{data.description}</p>}

      <Tabs value={tab} onValueChange={(v) => setParams(v === 'lecons' ? {} : { tab: v }, { replace: true })}>
        <TabsList className="mb-6 flex-wrap">
          <TabsTrigger value="lecons"><BookOpen /> {t('chapterPage.lessons')} ({data.lessons.length})</TabsTrigger>
          <TabsTrigger value="quiz"><Timer /> {t('chapterPage.quizzes')} ({data.quizzes.length})</TabsTrigger>
          <TabsTrigger value="exercices"><Dumbbell /> {t('chapterPage.exercises')} ({data.exercises.length})</TabsTrigger>
          <TabsTrigger value="series"><FileText /> {t('chapterPage.series')} ({data.series.length})</TabsTrigger>
          <TabsTrigger value="astuces"><Lightbulb /> {t('chapterPage.tips')} ({data.tips.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="lecons">
          {byCourse.length === 0 ? <p className="text-sm text-slate-500">{t('chapterPage.noLessons')}</p> : (
            <div className="space-y-4">
              {byCourse.map(([course, lessons]) => (
                <section key={course} className={cn(cardClasses, 'overflow-hidden')}>
                  <h2 dir="auto" className="border-b border-slate-100 bg-slate-50 px-5 py-3 font-bold rtl:text-right">{course}</h2>
                  <ul className="divide-y divide-slate-100">
                    {lessons.map((l) => (
                      <li key={l.lesson.lessonId} className="flex flex-wrap items-center gap-3 px-5 py-3">
                        <span className="min-w-0 flex-1">
                          <span dir="auto" className="block font-medium rtl:text-right">{l.lesson.lessonTitle}</span>
                          {!l.visibleToStudents && <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-400"><EyeOff className="size-3" /> {t('lessons.hidden')}</span>}
                        </span>
                        {l.publishedVersion != null && <Badge variant="green">{t('workspace.publishedVersion', { version: l.publishedVersion })}</Badge>}
                        {l.workingStatus && <ContentStatusBadge status={l.workingStatus} />}
                        {l.publishedVersion == null && l.workingStatus == null && <Badge variant="slate">{t('chapterPage.empty')}</Badge>}
                        <Link to={`/teacher/lessons/${l.lesson.lessonId}`} className={cn(buttonVariants({ variant: 'outline' }), 'px-3 py-1.5')}>{t('common:buttons.open')}</Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-slate-500">{t('chapterPage.lessonsHint')}</p>
        </TabsContent>

        <TabsContent value="quiz">
          <ItemsSection
            title={t('workspace.quizzes')} icon={<Timer className="size-5 text-brand-600" />}
            newLink={`/teacher/chapters/${chapterId}/quizzes/new`}
            items={data.quizzes}
            editLink={(q) => `/teacher/chapters/${chapterId}/quizzes/${q.id}`}
            meta={(q) => <>{countLabel('questions', q.questions.length)} · {q.timeLimitMinutes ? formatDuration(q.timeLimitMinutes) : t('workspace.noTimeLimit')} · {countLabel('attempts', q.maxAttempts)}</>}
            submitLabel={submitLabel}
            onAction={(id, action) => itemAction.mutate({ kind: 'quiz', id, action })}
            onDelete={(q) => setToDelete({ kind: 'quiz', id: q.id, title: q.title })}
          />
        </TabsContent>

        <TabsContent value="exercices">
          <ItemsSection
            title={t('workspace.exercises')} icon={<Dumbbell className="size-5 text-brand-600" />}
            newLink={`/teacher/chapters/${chapterId}/exercises/new`}
            items={data.exercises}
            editLink={(e) => `/teacher/chapters/${chapterId}/exercises/${e.id}`}
            meta={(e) => <><Badge variant={DIFFICULTY_TONE[e.difficulty]}>{difficultyLabel(e.difficulty)}</Badge> {countLabel('questions', e.questions.length)}</>}
            submitLabel={submitLabel}
            onAction={(id, action) => itemAction.mutate({ kind: 'exercise', id, action })}
            onDelete={(e) => setToDelete({ kind: 'exercise', id: e.id, title: e.title })}
          />
        </TabsContent>

        <TabsContent value="series">
          <section className={cn(cardClasses, 'p-6')}>
            <h2 className="flex items-center gap-2 text-lg font-bold"><FileText className="size-5 text-red-500" /> {t('workspace.series')}</h2>
            <p className="mt-1 mb-4 text-sm text-slate-600">{t('chapterPage.seriesHint')}</p>
            <SeriesEditor chapterId={chapterId} series={data.series} submitLabel={submitLabel} onChanged={refresh} />
          </section>
        </TabsContent>

        <TabsContent value="astuces">
          <section className={cn(cardClasses, 'p-6')}>
            <h2 className="flex items-center gap-2 text-lg font-bold"><Lightbulb className="size-5 text-amber-600" /> {t('workspace.tips')}</h2>
            <p className="mt-1 mb-4 text-sm text-slate-600">{t('chapterPage.tipsHint')}</p>
            <ChapterTipsEditor chapterId={chapterId} tips={data.tips} submitLabel={submitLabel} onChanged={refresh} />
          </section>
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={toDelete != null}
        title={t('workspace.deleteTitle')}
        message={t('workspace.deleteItem', { title: toDelete?.title ?? '' })}
        confirmLabel={t('common:buttons.delete')}
        loading={remove.isPending}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

/** Lessons grouped by course title, in reading order. */
function groupByCourse(lessons: AssignedLesson[]): [string, AssignedLesson[]][] {
  const groups = new Map<string, AssignedLesson[]>();
  for (const l of lessons) {
    const key = l.lesson.courseTitle ?? '';
    groups.set(key, [...(groups.get(key) ?? []), l]);
  }
  return [...groups.entries()];
}

function ItemsSection<T extends Exercise | Quiz>({ title, icon, newLink, items, editLink, meta, submitLabel, onAction, onDelete }: {
  title: string;
  icon: ReactNode;
  newLink: string;
  items: T[];
  editLink: (item: T) => string;
  meta: (item: T) => ReactNode;
  submitLabel: string;
  onAction: (id: number, action: 'submit' | 'withdraw') => void;
  onDelete: (item: T) => void;
}) {
  const { t } = useTranslation(['teacher', 'common']);
  return (
    <section className={cn(cardClasses, 'p-6')}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold">{icon} {title}</h2>
        <Link to={newLink} className={buttonVariants({ variant: 'outline' })}><Plus className="size-4" /> {t('workspace.new')}</Link>
      </div>
      {items.length === 0 ? <p className="text-sm text-slate-500">{t('workspace.noneYet')}</p> : (
        <ul className="divide-y divide-slate-100">
          {items.map((item) => (
            <li key={item.id} className="py-3">
              <div className="flex flex-wrap items-center gap-2">
                <p dir="auto" className="font-medium">{item.title}</p>
                <ContentStatusBadge status={item.status} />
                {item.locked && <Badge variant="slate">{t('workspace.locked', { count: item.attemptCount })}</Badge>}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">{meta(item)}</p>
              {item.status === 'REJECTED' && item.reviewComment && <p className="mt-1 text-xs text-red-700" dir="auto">{t('workspace.changesRequestedColon', { comment: item.reviewComment })}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {item.attemptCount > 0 && <Link to={`${editLink(item)}?onglet=resultats`} className={cn(buttonVariants({ variant: 'ghost' }), 'px-2 py-1 text-xs text-brand-700')}><BarChart3 className="size-3.5" /> {t('workspace.studentResults')}</Link>}
                {!item.locked && item.status !== 'PENDING' && <Link to={editLink(item)} className={cn(buttonVariants({ variant: 'ghost' }), 'px-2 py-1 text-xs')}><Pencil className="size-3.5" /> {t('common:buttons.edit')}</Link>}
                {(item.status === 'DRAFT' || item.status === 'REJECTED') && (
                  <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => onAction(item.id, 'submit')}><Send className="size-3.5" /> {submitLabel}</Button>
                )}
                {item.status === 'PENDING' && (
                  <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => onAction(item.id, 'withdraw')}><Undo2 className="size-3.5" /> {t('workspace.withdraw')}</Button>
                )}
                {item.status !== 'ARCHIVED' && (
                  <Button variant="ghost" className="px-2 py-1 text-xs text-red-600 hover:bg-red-50" onClick={() => onDelete(item)}><Trash2 className="size-3.5" /> {item.locked ? t('workspace.archive') : t('common:buttons.delete')}</Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
