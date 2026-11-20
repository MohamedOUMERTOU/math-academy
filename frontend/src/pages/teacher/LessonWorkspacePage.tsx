import { useRef, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, BarChart3, Dumbbell, Eye, EyeOff, FileText, FileUp, History, Lightbulb, Link2, MessageSquareWarning, Pencil, Plus, Send, Timer, Trash2, Undo2,
} from 'lucide-react';
import { qk, useVersions, useWorkspace } from '@/hooks/queries';
import { teacherApi } from '@/services/teacherApi';
import { errorMessage } from '@/services/api';
import { Markdown } from '@/components/Markdown';
import { ResourceIcon } from '@/components/ResourceIcon';
import { ResourcePreview, ResourceViewer } from '@/components/ResourceViewer';
import { TipsEditor } from '@/components/LessonTips';
import { SeriesEditor } from '@/components/SeriesEditor';
import { ContentStatusBadge } from '@/components/StatusBadges';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SelectField, TextField } from '@/components/ui/FormField';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { difficultyLabel, DIFFICULTY_TONE, formatBytes, isHeavyDocument, formatDate, formatDuration, countLabel, resourceTypeLabel } from '@/utils/format';
import type { Exercise, Quiz, Resource, ResourceType } from '@/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

const ACCEPT = '.pdf,.mp4,.webm,.ogg,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip';

/**
 * Where the assigned teacher prepares a lesson: the course PDF and optional video, series, tips,
 * exercises and quizzes, and the publication workflow.
 */
export function LessonWorkspacePage() {
  const lessonId = Number(useParams().lessonId);
  const { data, isLoading, error, refetch } = useWorkspace(lessonId);
  const [showVersions, setShowVersions] = useState(false);
  const versions = useVersions(lessonId, showVersions);
  const toast = useToast();
  const { t } = useTranslation(['teacher', 'common']);
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);

  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [linkModal, setLinkModal] = useState(false);
  const [link, setLink] = useState<{ title: string; url: string; type: ResourceType }>({ title: '', url: '', type: 'VIDEO' });
  const [toDelete, setToDelete] = useState<{ kind: 'resource' | 'exercise' | 'quiz'; id: number; title: string } | null>(null);

  const working = data?.working ?? null;
  const published = data?.published ?? null;
  const editable = !working || working.status === 'DRAFT' || working.status === 'REJECTED';

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: qk.workspace(lessonId) });
    void queryClient.invalidateQueries({ queryKey: ['teacher', 'lessons'] });
    void queryClient.invalidateQueries({ queryKey: qk.teacherDashboard });
    void queryClient.invalidateQueries({ queryKey: qk.versions(lessonId) });
  };
  const onError = (e: unknown) => toast.error(errorMessage(e));

  const submit = useMutation({
    mutationFn: () => teacherApi.submit(lessonId),
    onSuccess: (w) => { toast.success(w.working ? t('workspace.submitted') : t('workspace.published')); refresh(); },
    onError,
  });
  const withdraw = useMutation({ mutationFn: () => teacherApi.withdraw(lessonId), onSuccess: () => { toast.success(t('workspace.backToDraft')); refresh(); }, onError });
  const upload = useMutation({
    mutationFn: (file: File) => teacherApi.uploadResource(lessonId, file, uploadTitle || undefined, setUploadProgress),
    onMutate: (file) => { if (isHeavyDocument(file)) toast.info(t('common:messages.heavyFile', { size: formatBytes(file.size) })); },
    onSuccess: () => { toast.success(t('workspace.fileAdded')); setUploadTitle(''); refresh(); },
    onError,
    onSettled: () => setUploadProgress(null),
  });
  const addLink = useMutation({
    mutationFn: () => teacherApi.addLink(lessonId, link),
    onSuccess: () => { toast.success(t('workspace.linkAdded')); setLinkModal(false); setLink({ title: '', url: '', type: 'VIDEO' }); refresh(); },
    onError,
  });
  const remove = useMutation({
    mutationFn: async (t: { kind: 'resource' | 'exercise' | 'quiz'; id: number }) => {
      if (t.kind === 'resource') await teacherApi.deleteResource(t.id);
      else if (t.kind === 'exercise') await teacherApi.deleteExercise(t.id);
      else await teacherApi.deleteQuiz(t.id);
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
  const l = data.lesson;
  const submitLabel = data.approvalRequired ? t('workspace.submitForReview') : t('workspace.publish');

  return (
    <div className="space-y-8">
      <Link to="/teacher/lessons" className={cn(buttonVariants({ variant: 'ghost' }), '-ms-3 text-sm')}><ArrowLeft className="size-4 rtl:-scale-x-100" /> {t('lessons.title')}</Link>
      <PageHeader
        title={l.lessonTitle}
        description={`${l.curriculumTitle} · ${l.categoryName} · ${l.chapterTitle}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {published && <Badge variant="green">{t('workspace.publishedVersion', { version: published.version })}</Badge>}
            {working && <ContentStatusBadge status={working.status} />}
            <Button disabled={!editable || submit.isPending || !working} onClick={() => submit.mutate()}>
              <Send className="size-4" /> {submitLabel}
            </Button>
          </div>
        }
      />

      {working?.status === 'REJECTED' && working.reviewComment && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <MessageSquareWarning className="mt-0.5 size-5 shrink-0" />
          <div><p className="font-semibold">{t('workspace.changesRequested')}</p><p dir="auto">{working.reviewComment}</p></div>
        </div>
      )}
      {working?.status === 'PENDING' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p>{t('workspace.pendingNote', { version: working.version })}</p>
          <Button variant="outline" onClick={() => withdraw.mutate()} disabled={withdraw.isPending}><Undo2 className="size-4" /> {t('workspace.withdrawToEdit')}</Button>
        </div>
      )}

      {/* ---- resources */}
      <section className={cn(cardClasses, 'p-6')}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold"><FileUp className="size-5 text-brand-600" /> {t('workspace.courseFiles')}</h2>
            <p className="mt-1 text-sm text-slate-600">{t('workspace.courseFilesHint')}</p>
          </div>
          <Button variant="outline" disabled={!editable} onClick={() => setLinkModal(true)}><Link2 className="size-4" /> {t('workspace.addLink')}</Button>
        </div>
        <div className="mb-5 grid gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <TextField label={t('workspace.nextFileTitle')} value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)} placeholder={t('workspace.nextFilePlaceholder')} />
          <input ref={fileInput} type="file" accept={ACCEPT} className="hidden" onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload.mutate(f);
            e.target.value = '';
          }} />
          <Button disabled={!editable || upload.isPending} onClick={() => fileInput.current?.click()}>
            <FileUp className="size-4" /> {upload.isPending ? t('common:buttons.sending') : t('workspace.addFile')}
          </Button>
          {uploadProgress != null && <div className="sm:col-span-2"><ProgressBar value={uploadProgress} label={t('workspace.uploadProgress')} /></div>}
          <p className="text-xs text-slate-500 sm:col-span-2">{t('workspace.fileLimits')}</p>
        </div>
        <ResourceList
          title={working ? t('workspace.draftVersion', { version: working.version }) : published ? t('workspace.publishedFiles', { version: published.version }) : t('workspace.noFile')}
          resources={working?.resources ?? published?.resources ?? []}
          canDelete={!!working && editable}
          onDelete={(r) => setToDelete({ kind: 'resource', id: r.id, title: r.title })}
        />
        {!working && published && published.resources.length > 0 && (
          <p className="mt-2 text-xs text-slate-500">{t('workspace.removePublished')}</p>
        )}
        {!data.approvalRequired && <p className="mt-3 text-xs text-slate-500">{t('workspace.directPublishing')}</p>}
      </section>

      {/* ---- exercise series: statement PDF + optional solution PDF */}
      <section className={cn(cardClasses, 'p-6')}>
        <h2 className="flex items-center gap-2 text-lg font-bold"><FileText className="size-5 text-red-500" /> {t('workspace.series')}</h2>
        <p className="mt-1 mb-4 text-sm text-slate-600">{t('workspace.seriesHint')}</p>
        <SeriesEditor lessonId={lessonId} editable={editable}
          series={working?.series ?? published?.series ?? []}
          onSaved={(w) => { queryClient.setQueryData(qk.workspace(lessonId), w); refresh(); }} />
      </section>

      {/* ---- quizzes, and the online exercises of older lessons (no new ones: series are PDF files) */}
      <div className="grid gap-6 xl:grid-cols-2">
        {data.exercises.length > 0 && <ItemsSection
          title={t('workspace.exercises')} icon={<Dumbbell className="size-5 text-brand-600" />}
          items={data.exercises}
          editLink={(e) => `/teacher/lessons/${lessonId}/exercises/${e.id}`}
          meta={(e) => <><Badge variant={DIFFICULTY_TONE[(e as Exercise).difficulty]}>{difficultyLabel((e as Exercise).difficulty)}</Badge> {countLabel('questions', e.questions.length)}</>}
          submitLabel={submitLabel}
          onAction={(id, action) => itemAction.mutate({ kind: 'exercise', id, action })}
          onDelete={(e) => setToDelete({ kind: 'exercise', id: e.id, title: e.title })}
        />}
        <ItemsSection
          title={t('workspace.quizzes')} icon={<Timer className="size-5 text-brand-600" />}
          newLink={`/teacher/lessons/${lessonId}/quizzes/new`}
          items={data.quizzes}
          editLink={(q) => `/teacher/lessons/${lessonId}/quizzes/${q.id}`}
          meta={(q) => {
            const quiz = q as Quiz;
            return <>{countLabel('questions', quiz.questions.length)} · {quiz.timeLimitMinutes ? formatDuration(quiz.timeLimitMinutes) : t('workspace.noTimeLimit')} · {countLabel('attempts', quiz.maxAttempts)}</>;
          }}
          submitLabel={submitLabel}
          onAction={(id, action) => itemAction.mutate({ kind: 'quiz', id, action })}
          onDelete={(q) => setToDelete({ kind: 'quiz', id: q.id, title: q.title })}
        />
      </div>

      {/* ---- tips: about the course, a series or an exam exercise of the chapter */}
      <section className={cn(cardClasses, 'p-6')}>
        <h2 className="flex items-center gap-2 text-lg font-bold"><Lightbulb className="size-5 text-amber-600" /> {t('workspace.tips')}</h2>
        <p className="mt-1 mb-4 text-sm text-slate-600">{t('workspace.tipsHint')}</p>
        <TipsEditor lessonId={lessonId} editable={editable}
          tips={working?.tips ?? published?.tips ?? []}
          targets={{ series: working?.series ?? published?.series ?? [], exams: data.exams, exercises: data.exercises }}
          onSaved={(w) => { queryClient.setQueryData(qk.workspace(lessonId), w); refresh(); }} />
      </section>

      {/* ---- history */}
      <section className={cn(cardClasses, 'p-6')}>
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold"><History className="size-5 text-slate-500" /> {t('workspace.history')}</h2>
          <Button variant="ghost" className="text-sm" onClick={() => setShowVersions((v) => !v)}>{showVersions ? t('workspace.hideVersions') : t('workspace.showVersions')}</Button>
        </div>
        {data.reviews.length === 0 ? <p className="mt-3 text-sm text-slate-500">{t('workspace.noReviews')}</p> : (
          <ul className="mt-4 divide-y divide-slate-100 text-sm">
            {data.reviews.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-2">
                <Badge variant={r.decision === 'APPROVED' ? 'green' : 'red'}>{r.automatic ? t('workspace.publishedDirectly') : r.decision === 'APPROVED' ? t('workspace.accepted') : t('workspace.refused')}</Badge>
                <span>{t('workspace.versionLine', { version: r.version, reviewer: r.reviewerName, date: formatDate(r.createdAt) })}</span>
                {r.comment && <span className="text-slate-600" dir="auto">— {r.comment}</span>}
              </li>
            ))}
          </ul>
        )}
        {showVersions && versions.data && (
          <ul className="mt-4 space-y-3">
            {versions.data.map((v) => (
              <li key={v.id} className="rounded-xl border border-slate-200 p-4">
                <div className="mb-2 flex items-center gap-2 text-sm"><strong>v{v.version}</strong> <ContentStatusBadge status={v.status} /> <span className="text-slate-500">{v.authorName} · {formatDate(v.updatedAt)}</span></div>
                <details><summary className="cursor-pointer text-sm text-brand-600">{t('workspace.preview')}</summary><div className="mt-3"><Markdown compact>{v.bodyMarkdown}</Markdown></div></details>
              </li>
            ))}
          </ul>
        )}
      </section>

      {published && (
        <section>
          <h2 className="mb-3 text-lg font-bold">{t('workspace.studentsSee', { version: published.version })}</h2>
          {published.bodyMarkdown.trim() !== '' && <Card className="px-6 py-6"><Markdown>{published.bodyMarkdown}</Markdown></Card>}
          {published.resources.length > 0 && <div className="mt-4"><ResourceViewer resources={published.resources} /></div>}
        </section>
      )}

      <Modal open={linkModal} onClose={() => setLinkModal(false)} title={t('workspace.linkTitle')}
        footer={<>
          <Button variant="outline" onClick={() => setLinkModal(false)}>{t('common:buttons.cancel')}</Button>
          <Button disabled={!link.title || !link.url || addLink.isPending} onClick={() => addLink.mutate()}>{t('common:buttons.add')}</Button>
        </>}>
        <div className="space-y-4">
          <TextField label={t('common:labels.title')} value={link.title} onChange={(e) => setLink({ ...link, title: e.target.value })} />
          <TextField label={t('workspace.url')} dir="ltr" placeholder="https://www.youtube.com/watch?v=…" value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} />
          <SelectField label={t('common:labels.type')} value={link.type} onChange={(e) => setLink({ ...link, type: e.target.value as ResourceType })}>
            <option value="VIDEO">{t('workspace.videoOption')}</option><option value="LINK">{t('workspace.webPage')}</option>
          </SelectField>
        </div>
      </Modal>
      <ConfirmDialog
        open={toDelete != null}
        title={t('workspace.deleteTitle')}
        message={toDelete?.kind === 'resource' ? t('workspace.deleteResource', { title: toDelete.title })
          : t('workspace.deleteItem', { title: toDelete?.title ?? '' })}
        confirmLabel={t('common:buttons.delete')}
        loading={remove.isPending}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

function ResourceList({ title, resources, canDelete, onDelete }: {
  title: string; resources: Resource[]; canDelete: boolean; onDelete: (r: Resource) => void;
}) {
  const { t } = useTranslation(['teacher', 'common']);
  // the teacher watches a video, reads a PDF or checks a YouTube link before sending the lesson
  const [open, setOpen] = useState<Set<number>>(new Set());
  const toggle = (id: number) => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  return (
    <div>
      <p className="mb-2 text-xs font-semibold tracking-wide text-slate-400 uppercase">{title}</p>
      {resources.length === 0 ? <p className="text-sm text-slate-500">{t('workspace.noFiles')}</p> : (
        <ul className="divide-y divide-slate-100">
          {resources.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
              <ResourceIcon type={r.type} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{r.title}</p>
                <p className="truncate text-xs text-slate-500">{resourceTypeLabel(r.type)}{r.originalFilename ? ` · ${r.originalFilename}` : ''}{r.sizeBytes ? ` · ${formatBytes(r.sizeBytes)}` : ''}{r.externalUrl ? ` · ${r.externalUrl}` : ''}</p>
              </div>
              <Button variant="outline" className={cn('size-9 shrink-0 p-0', open.has(r.id) && 'border-brand-300 bg-brand-50 text-brand-700')}
                aria-expanded={open.has(r.id)} onClick={() => toggle(r.id)}
                aria-label={open.has(r.id) ? t('common:pdf.hide', { title: r.title }) : t('common:pdf.show', { title: r.title })}
                title={open.has(r.id) ? t('common:pdf.hide', { title: r.title }) : t('common:pdf.show', { title: r.title })}>
                {open.has(r.id) ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </Button>
              {canDelete && (
                <Button variant="ghost" className="p-2 text-red-600 hover:bg-red-50" onClick={() => onDelete(r)} aria-label={t('workspace.deleteNamed', { title: r.title })}><Trash2 className="size-4" /></Button>
              )}
              {open.has(r.id) && <div className="w-full basis-full overflow-hidden rounded-xl border border-slate-200"><ResourcePreview resource={r} /></div>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ItemsSection<T extends Exercise | Quiz>({ title, icon, newLink, items, editLink, meta, submitLabel, onAction, onDelete }: {
  title: string;
  icon: ReactNode;
  /** Omitted: no new item can be created here. */
  newLink?: string;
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
        {newLink && <Link to={newLink} className={buttonVariants({ variant: 'outline' })}><Plus className="size-4" /> {t('workspace.new')}</Link>}
      </div>
      {items.length === 0 ? <p className="text-sm text-slate-500">{t('workspace.noneYet')}</p> : (
        <ul className="divide-y divide-slate-100">
          {items.map((item) => (
            <li key={item.id} className="py-3">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium">{item.title}</p>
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
