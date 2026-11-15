import { useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowLeft, ArrowUp, Eye, EyeOff, ImageUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { qk, useAdminUsers, useCurriculumTree } from '@/hooks/queries';
import { adminApi, type StructureLevel } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import { CurriculumForm } from '@/components/CurriculumForm';
import { ContentStatusBadge, CurriculumStatusBadge } from '@/components/StatusBadges';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState, InlineError } from '@/components/ui/ErrorState';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextAreaField, TextField } from '@/components/ui/FormField';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { curriculumStatusLabel, formatPrice, levelAndStream } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { CurriculumStatus, LessonNode } from '@/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { NativeSelect } from '@/components/ui/native-select';
import { useTranslation } from 'react-i18next';

type NodeForm =
  | { mode: 'add'; level: StructureLevel; parentId: number }
  | { mode: 'edit'; level: StructureLevel; id: number; name: string; description: string | null; minutes?: number };

/** The administrator's curriculum editor: structure, order, activation, teacher assignment and publication. */
export function AdminCurriculumEditorPage() {
  const id = Number(useParams().curriculumId);
  const { data, isLoading, error, refetch } = useCurriculumTree(id);
  const teachers = useAdminUsers({ role: 'TEACHER', status: 'ACTIVE', size: 100 });
  const [nodeForm, setNodeForm] = useState<NodeForm | null>(null);
  const [editInfo, setEditInfo] = useState(false);
  const [toDelete, setToDelete] = useState<{ level: StructureLevel | 'curricula'; id: number; title: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const { t } = useTranslation(['admin', 'common']);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: qk.curriculumTree(id) });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'curricula'] });
    void queryClient.invalidateQueries({ queryKey: qk.adminStats });
  };
  const onError = (e: unknown) => toast.error(errorMessage(e));
  const run = useMutation({ mutationFn: (fn: () => Promise<unknown>) => fn(), onSuccess: refresh, onError });

  const updateInfo = useMutation({
    mutationFn: (b: Parameters<typeof adminApi.updateCurriculum>[1]) => adminApi.updateCurriculum(id, b),
    onSuccess: () => { toast.success(t('editor.updated')); setEditInfo(false); refresh(); },
  });
  const saveNode = useMutation({
    mutationFn: async (v: { name: string; description: string; minutes: number }) => {
      if (!nodeForm) return;
      const desc = v.description || undefined;
      if (nodeForm.mode === 'add') {
        if (nodeForm.level === 'categories') return adminApi.addCategory(nodeForm.parentId, { name: v.name, description: desc });
        if (nodeForm.level === 'chapters') return adminApi.addChapter(nodeForm.parentId, { title: v.name, description: desc });
        return adminApi.addLesson(nodeForm.parentId, { title: v.name, summary: desc, estimatedMinutes: v.minutes });
      }
      if (nodeForm.level === 'categories') return adminApi.updateCategory(nodeForm.id, { name: v.name, description: desc });
      if (nodeForm.level === 'chapters') return adminApi.updateChapter(nodeForm.id, { title: v.name, description: desc });
      return adminApi.updateLesson(nodeForm.id, { title: v.name, summary: desc, estimatedMinutes: v.minutes });
    },
    onSuccess: () => { toast.success(t('editor.saved')); setNodeForm(null); refresh(); },
  });
  const remove = useMutation({
    mutationFn: async (target: { level: StructureLevel | 'curricula'; id: number }) => {
      if (target.level === 'curricula') await adminApi.deleteCurriculum(target.id);
      else await adminApi.remove(target.level, target.id);
    },
    onSuccess: (_, target) => {
      toast.success(t('editor.deleted'));
      if (target.level === 'curricula') navigate('/admin/curricula');
      else refresh();
    },
    onError,
    onSettled: () => setToDelete(null),
  });

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  const c = data.curriculum;

  /** Swaps an element with its neighbour and sends the full new order. */
  const move = (parentPath: string, ids: number[], index: number, delta: number) => {
    const next = [...ids];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    run.mutate(() => adminApi.reorder(parentPath, next));
  };

  const setStatus = (status: CurriculumStatus) => run.mutate(() => adminApi.setCurriculumStatus(id, status).then(() => toast.success(t('editor.statusChanged', { status: curriculumStatusLabel(status).toLowerCase() }))));

  return (
    <div className="space-y-8">
      <Link to="/admin/curricula" className={cn(buttonVariants({ variant: 'ghost' }), '-ms-3 text-sm')}><ArrowLeft className="size-4 rtl:-scale-x-100" /> {t('editor.allCurricula')}</Link>
      <PageHeader
        title={c.title}
        description={`${levelAndStream(c.level, c.stream)} · ${formatPrice(c.price)} · ${t('editor.enrolled', { count: data.enrolledStudents })}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CurriculumStatusBadge status={c.status} />
            {c.status !== 'PUBLISHED' && <Button onClick={() => setStatus('PUBLISHED')}>{t('editor.publish')}</Button>}
            {c.status === 'PUBLISHED' && <Button variant="outline" onClick={() => setStatus('DRAFT')}>{t('editor.unpublish')}</Button>}
            {c.status !== 'ARCHIVED' && <Button variant="outline" onClick={() => setStatus('ARCHIVED')}>{t('editor.archive')}</Button>}
            <Button variant="outline" onClick={() => setEditInfo(true)}><Pencil className="size-4" /> {t('editor.info')}</Button>
            <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) run.mutate(() => adminApi.uploadThumbnail(id, f).then(() => toast.success(t('editor.imageUpdated'))));
              e.target.value = '';
            }} />
            <Button variant="outline" onClick={() => fileInput.current?.click()}><ImageUp className="size-4" /> {t('editor.image')}</Button>
            <Button variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setToDelete({ level: 'curricula', id, title: c.title })}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        }
      />

      {data.categories.length === 0 && <p className="text-sm text-slate-500">{t('editor.startHint')}</p>}

      <div className="space-y-6">
        {data.categories.map((ca, ci) => (
          <section key={ca.id} className={cn(cardClasses, 'p-5', !ca.active && 'opacity-70')}>
            <NodeHeader
              title={ca.name} label={t('editor.category')} active={ca.active} big
              onUp={ci > 0 ? () => move(`curricula/${id}/categories`, data.categories.map((x) => x.id), ci, -1) : undefined}
              onDown={ci < data.categories.length - 1 ? () => move(`curricula/${id}/categories`, data.categories.map((x) => x.id), ci, 1) : undefined}
              onToggle={() => run.mutate(() => adminApi.setActive('categories', ca.id, !ca.active))}
              onEdit={() => setNodeForm({ mode: 'edit', level: 'categories', id: ca.id, name: ca.name, description: ca.description })}
              onDelete={() => setToDelete({ level: 'categories', id: ca.id, title: ca.name })}
            />
            <div className="mt-4 space-y-4 border-s-2 border-brand-100 ps-4">
              {ca.chapters.map((ch, hi) => (
                <div key={ch.id} className={cn('rounded-xl border border-slate-200 p-4', !ch.active && 'opacity-70')}>
                  <NodeHeader
                    title={ch.title} label={t('editor.chapter')} active={ch.active}
                    onUp={hi > 0 ? () => move(`categories/${ca.id}/chapters`, ca.chapters.map((x) => x.id), hi, -1) : undefined}
                    onDown={hi < ca.chapters.length - 1 ? () => move(`categories/${ca.id}/chapters`, ca.chapters.map((x) => x.id), hi, 1) : undefined}
                    onToggle={() => run.mutate(() => adminApi.setActive('chapters', ch.id, !ch.active))}
                    onEdit={() => setNodeForm({ mode: 'edit', level: 'chapters', id: ch.id, name: ch.title, description: ch.description })}
                    onDelete={() => setToDelete({ level: 'chapters', id: ch.id, title: ch.title })}
                  />
                  <ul className="mt-3 divide-y divide-slate-100">
                    {ch.lessons.map((l, li) => (
                      <LessonRow
                        key={l.id} lesson={l}
                        teachers={teachers.data?.content ?? []}
                        onUp={li > 0 ? () => move(`chapters/${ch.id}/lessons`, ch.lessons.map((x) => x.id), li, -1) : undefined}
                        onDown={li < ch.lessons.length - 1 ? () => move(`chapters/${ch.id}/lessons`, ch.lessons.map((x) => x.id), li, 1) : undefined}
                        onToggle={() => run.mutate(() => adminApi.setActive('lessons', l.id, !l.active))}
                        onEdit={() => setNodeForm({ mode: 'edit', level: 'lessons', id: l.id, name: l.title, description: l.summary, minutes: l.estimatedMinutes })}
                        onDelete={() => setToDelete({ level: 'lessons', id: l.id, title: l.title })}
                        onAssign={(teacherId) => run.mutate(() => (teacherId
                          ? adminApi.assignTeacher(l.id, teacherId).then(() => toast.success(t('editor.teacherAssigned')))
                          : adminApi.revokeTeacher(l.id).then(() => toast.success(t('editor.teacherRemoved')))))}
                      />
                    ))}
                  </ul>
                  <Button variant="ghost" className="mt-2 text-sm" onClick={() => setNodeForm({ mode: 'add', level: 'lessons', parentId: ch.id })}>
                    <Plus className="size-4" /> {t('editor.addLesson')}
                  </Button>
                </div>
              ))}
              <Button variant="ghost" className="text-sm" onClick={() => setNodeForm({ mode: 'add', level: 'chapters', parentId: ca.id })}>
                <Plus className="size-4" /> {t('editor.addChapter')}
              </Button>
            </div>
          </section>
        ))}
        <Button variant="outline" onClick={() => setNodeForm({ mode: 'add', level: 'categories', parentId: id })}>
          <Plus className="size-4" /> {t('editor.addCategory')}
        </Button>
      </div>

      <Modal open={editInfo} onClose={() => setEditInfo(false)} title={t('editor.infoTitle')} size="lg">
        <CurriculumForm
          initial={{ title: c.title, description: data.description, level: c.level, stream: c.stream, price: c.price, featured: c.featured }}
          submitLabel={t('common:buttons.save')} submitting={updateInfo.isPending} error={updateInfo.error ? errorMessage(updateInfo.error) : null}
          onSubmit={(b) => updateInfo.mutate(b)}
        />
      </Modal>
      {nodeForm && (
        <NodeModal form={nodeForm} saving={saveNode.isPending} error={saveNode.error ? errorMessage(saveNode.error) : null}
          onClose={() => setNodeForm(null)} onSave={(v) => saveNode.mutate(v)} />
      )}
      <ConfirmDialog
        open={toDelete != null}
        title={t('editor.deleteTitle')}
        message={t('editor.deleteMessage', { title: toDelete?.title ?? '' })}
        confirmLabel={t('common:buttons.delete')}
        loading={remove.isPending}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

function NodeHeader({ title, label, active, big, onUp, onDown, onToggle, onEdit, onDelete }: {
  title: string; label: string; active: boolean; big?: boolean;
  onUp?: () => void; onDown?: () => void; onToggle: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const { t } = useTranslation(['admin', 'common']);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold tracking-wide text-slate-400 uppercase">{label}</span>
      <h3 className={cn('font-semibold', big && 'text-lg font-bold')}>{title}</h3>
      {!active && <Badge variant="slate">{t('editor.inactive')}</Badge>}
      <Toolbar onUp={onUp} onDown={onDown} onToggle={onToggle} active={active} onEdit={onEdit} onDelete={onDelete} />
    </div>
  );
}

function Toolbar({ onUp, onDown, onToggle, active, onEdit, onDelete, children }: {
  onUp?: () => void; onDown?: () => void; onToggle: () => void; active: boolean; onEdit: () => void; onDelete: () => void; children?: ReactNode;
}) {
  const { t } = useTranslation(['admin', 'common']);
  return (
    <div className="ms-auto flex items-center gap-1">
      {children}
      <Button variant="ghost" className="p-1.5" disabled={!onUp} onClick={onUp} aria-label={t('common:buttons.moveUp')}><ArrowUp className="size-4" /></Button>
      <Button variant="ghost" className="p-1.5" disabled={!onDown} onClick={onDown} aria-label={t('common:buttons.moveDown')}><ArrowDown className="size-4" /></Button>
      <Button variant="ghost" className="p-1.5" onClick={onToggle} aria-label={active ? t('editor.deactivate') : t('editor.activate')} title={active ? t('editor.deactivate') : t('editor.activate')}>
        {active ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
      </Button>
      <Button variant="ghost" className="p-1.5" onClick={onEdit} aria-label={t('common:buttons.edit')}><Pencil className="size-4" /></Button>
      <Button variant="ghost" className="p-1.5 text-red-600 hover:bg-red-50" onClick={onDelete} aria-label={t('common:buttons.delete')}><Trash2 className="size-4" /></Button>
    </div>
  );
}

function LessonRow({ lesson: l, teachers, onUp, onDown, onToggle, onEdit, onDelete, onAssign }: {
  lesson: LessonNode;
  teachers: { id: number; fullName: string | null; email: string | null }[];
  onUp?: () => void; onDown?: () => void; onToggle: () => void; onEdit: () => void; onDelete: () => void;
  onAssign: (teacherId: number | null) => void;
}) {
  const { t } = useTranslation(['admin', 'common']);
  return (
    <li className={cn('flex flex-wrap items-center gap-3 py-2.5', !l.active && 'opacity-60')}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{l.title}</p>
        <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {l.estimatedMinutes} min
          {l.available ? <Badge variant="green">{t('editor.publishedContent')}</Badge> : <Badge variant="slate">{t('editor.noPublishedContent')}</Badge>}
          {l.workingStatus && <ContentStatusBadge status={l.workingStatus} />}
          {!l.active && <Badge variant="slate">{t('editor.inactiveLesson')}</Badge>}
        </p>
      </div>
      <NativeSelect
        wrapperClassName="w-52 shrink-0"
        className={cn('py-1.5 text-xs', !l.teacher && 'border-amber-300 bg-amber-50')}
        aria-label={t('editor.teacherOf', { title: l.title })}
        value={l.teacher?.id ?? ''}
        onChange={(e) => onAssign(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">{t('editor.noTeacher')}</option>
        {l.teacher && !teachers.some((t) => t.id === l.teacher!.id) && <option value={l.teacher.id}>{l.teacher.fullName}</option>}
        {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName ?? t.email}</option>)}
      </NativeSelect>
      <Toolbar onUp={onUp} onDown={onDown} onToggle={onToggle} active={l.active} onEdit={onEdit} onDelete={onDelete} />
    </li>
  );
}

const NODE_TITLES = {
  add: { categories: 'editor.addCategoryTitle', chapters: 'editor.addChapterTitle', lessons: 'editor.addLessonTitle' },
  edit: { categories: 'editor.editCategoryTitle', chapters: 'editor.editChapterTitle', lessons: 'editor.editLessonTitle' },
} as const;

function NodeModal({ form, saving, error, onClose, onSave }: {
  form: NodeForm; saving: boolean; error: string | null; onClose: () => void;
  onSave: (v: { name: string; description: string; minutes: number }) => void;
}) {
  const isLesson = form.level === 'lessons';
  const { t } = useTranslation(['admin', 'common']);
  const [name, setName] = useState(form.mode === 'edit' ? form.name : '');
  const [description, setDescription] = useState(form.mode === 'edit' ? form.description ?? '' : '');
  const [minutes, setMinutes] = useState(form.mode === 'edit' ? form.minutes ?? 30 : 30);
  return (
    <Modal open onClose={onClose} title={t(NODE_TITLES[form.mode][form.level])}
      footer={<>
        <Button variant="outline" onClick={onClose}>{t('common:buttons.cancel')}</Button>
        <Button disabled={!name.trim() || saving} onClick={() => onSave({ name: name.trim(), description: description.trim(), minutes })}>
          {saving ? t('common:buttons.saving') : t('common:buttons.save')}
        </Button>
      </>}>
      <div className="space-y-4">
        <TextField label={form.level === 'categories' ? t('common:labels.name') : t('common:labels.title')} value={name} maxLength={200} onChange={(e) => setName(e.target.value)} autoFocus />
        <TextAreaField label={isLesson ? t('editor.summary') : t('editor.descriptionOptional')} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        {isLesson && <TextField label={t('editor.minutes')} type="number" min={0} max={1000} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />}
        <InlineError message={error} />
      </div>
    </Modal>
  );
}
