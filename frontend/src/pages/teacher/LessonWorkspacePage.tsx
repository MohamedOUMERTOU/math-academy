import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, Eye, FileUp, History, Link2, MessageSquareWarning, Network, NotebookText, Send, Trash2, Undo2,
} from 'lucide-react';
import { qk, useVersions, useWorkspace } from '@/hooks/queries';
import { teacherApi } from '@/services/teacherApi';
import { errorMessage } from '@/services/api';
import { Markdown } from '@/components/Markdown';
import { ResourceIcon } from '@/components/ResourceIcon';
import { ResourceViewer, viewedResource } from '@/components/ResourceViewer';
import { FileViewerDialog } from '@/components/FileViewerDialog';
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
import { formatBytes, isHeavyDocument, formatDate, resourceTypeLabel } from '@/utils/format';
import type { Resource, ResourceType } from '@/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

const ACCEPT = '.pdf,.mp4,.webm,.ogg,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip';

/**
 * Where the programme's teacher prepares a lesson: the course (PDF, optional video, text), the lesson's summary
 * and mind map, and the publication workflow. Quizzes, series and tips are written on the chapter page.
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
  const [toDelete, setToDelete] = useState<{ id: number; title: string } | null>(null);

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
    mutationFn: (id: number) => teacherApi.deleteResource(id),
    onSuccess: () => { toast.success(t('workspace.deleted')); refresh(); },
    onError,
    onSettled: () => setToDelete(null),
  });
  const setFile = useMutation({
    mutationFn: ({ part, file }: { part: 'summary' | 'mind-map'; file: File }) => teacherApi.setLessonFile(lessonId, part, file),
    onSuccess: (_r, v) => { toast.success(v.part === 'summary' ? t('workspace.summarySaved') : t('workspace.mindMapSaved')); refresh(); },
    onError,
  });

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  const l = data.lesson;
  const submitLabel = data.approvalRequired ? t('workspace.submitForReview') : t('workspace.publish');

  return (
    <div className="space-y-8">
      <Link to={`/teacher/chapters/${l.chapterId}`} className={cn(buttonVariants({ variant: 'ghost' }), '-ms-3 text-sm')}><ArrowLeft className="size-4 rtl:-scale-x-100" /> {l.chapterTitle}</Link>
      <PageHeader
        title={l.lessonTitle ?? ''}
        description={`${l.curriculumTitle} · ${t('common:outline.semester', { number: l.semesterNumber })} · ${l.chapterTitle} · ${l.courseTitle}`}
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
          onDelete={(r) => setToDelete({ id: r.id, title: r.title })}
        />
        {!working && published && published.resources.length > 0 && (
          <p className="mt-2 text-xs text-slate-500">{t('workspace.removePublished')}</p>
        )}
        {!data.approvalRequired && <p className="mt-3 text-xs text-slate-500">{t('workspace.directPublishing')}</p>}
      </section>

      {/* ---- the lesson's summary and mind map: an image or a PDF each */}
      <section className={cn(cardClasses, 'p-6')}>
        <h2 className="text-lg font-bold">{t('workspace.summaryAndMap')}</h2>
        <p className="mt-1 mb-4 text-sm text-slate-600">{t('workspace.summaryAndMapHint')}</p>
        <div className="grid gap-4 md:grid-cols-2">
          <LessonFileSlot title={t('workspace.summary')} icon={<NotebookText className="size-5 text-brand-600" />}
            file={working ? working.summary : published?.summary ?? null} editable={editable} busy={setFile.isPending}
            onPick={(file) => setFile.mutate({ part: 'summary', file })}
            onDelete={working && editable && working.summary ? () => setToDelete({ id: working.summary!.id, title: t('workspace.summary') }) : undefined} />
          <LessonFileSlot title={t('workspace.mindMap')} icon={<Network className="size-5 text-violet-600" />}
            file={working ? working.mindMap : published?.mindMap ?? null} editable={editable} busy={setFile.isPending}
            onPick={(file) => setFile.mutate({ part: 'mind-map', file })}
            onDelete={working && editable && working.mindMap ? () => setToDelete({ id: working.mindMap!.id, title: t('workspace.mindMap') }) : undefined} />
        </div>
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
        message={t('workspace.deleteResource', { title: toDelete?.title ?? '' })}
        confirmLabel={t('common:buttons.delete')}
        loading={remove.isPending}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

function ResourceList({ title, resources, canDelete, onDelete }: {
  title: string; resources: Resource[]; canDelete: boolean; onDelete: (r: Resource) => void;
}) {
  const { t } = useTranslation(['teacher', 'common']);
  // the teacher reads a PDF, watches a video or checks a YouTube link before sending the lesson
  const [viewing, setViewing] = useState<Resource | null>(null);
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
              <Button variant="outline" className="size-9 shrink-0 p-0" onClick={() => setViewing(r)}
                aria-label={t('common:pdf.show', { title: r.title })} title={t('common:pdf.show', { title: r.title })}>
                <Eye className="size-4" />
              </Button>
              {canDelete && (
                <Button variant="ghost" className="p-2 text-red-600 hover:bg-red-50" onClick={() => onDelete(r)} aria-label={t('workspace.deleteNamed', { title: r.title })}><Trash2 className="size-4" /></Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <FileViewerDialog file={viewing && viewedResource(viewing)} onClose={() => setViewing(null)} />
    </div>
  );
}

/** The summary or the mind map of the lesson: shows the current file and lets the teacher replace it. */
function LessonFileSlot({ title, icon, file, editable, busy, onPick, onDelete }: {
  title: string;
  icon: React.ReactNode;
  file: Resource | null;
  editable: boolean;
  busy: boolean;
  onPick: (file: File) => void;
  onDelete?: () => void;
}) {
  const { t } = useTranslation(['teacher', 'common']);
  const input = useRef<HTMLInputElement>(null);
  const [viewing, setViewing] = useState(false);
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4">
      <p className="flex items-center gap-2 font-semibold">{icon} {title}</p>
      {file ? (
        <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
          <ResourceIcon type={file.type} />
          <span className="min-w-0 flex-1 truncate">{file.originalFilename}{file.sizeBytes ? ` · ${formatBytes(file.sizeBytes)}` : ''}</span>
          <Button variant="outline" className="size-9 shrink-0 p-0" onClick={() => setViewing(true)}
            aria-label={t('common:pdf.show', { title })} title={t('common:pdf.show', { title })}><Eye className="size-4" /></Button>
          {onDelete && (
            <Button variant="ghost" className="p-2 text-red-600 hover:bg-red-50" onClick={onDelete} aria-label={t('workspace.deleteNamed', { title })}><Trash2 className="size-4" /></Button>
          )}
        </p>
      ) : <p className="mt-2 text-sm text-slate-500">{t('workspace.noLessonFile')}</p>}
      <input ref={input} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.gif" className="hidden" onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) onPick(f);
        e.target.value = '';
      }} />
      <Button variant="outline" className="mt-3" disabled={!editable || busy} onClick={() => input.current?.click()}>
        <FileUp className="size-4" /> {file ? t('workspace.replaceFile') : t('workspace.addImageOrPdf')}
      </Button>
      {file && <FileViewerDialog file={viewing ? viewedResource({ ...file, title }) : null} onClose={() => setViewing(false)} />}
    </div>
  );
}
