import { useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowLeft, ArrowUp, Eye, EyeOff, ImageUp, Pencil, Plus, Trash2, UserRound } from 'lucide-react';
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
import type { ChapterNode, CurriculumStatus, LessonNode, ModuleNode, SemesterNode } from '@/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { NativeSelect } from '@/components/ui/native-select';
import { useTranslation } from 'react-i18next';

type NodeForm =
  | { mode: 'add'; level: StructureLevel; parentId: number }
  | { mode: 'edit'; level: StructureLevel; id: number; name: string; description: string | null; minutes?: number };

/**
 * The administrator's programme editor: the two semesters (fixed), their chapters, courses and lessons; order,
 * activation, the programme's teacher and publication.
 */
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
        if (nodeForm.level === 'modules') return adminApi.addModule(nodeForm.parentId, { title: v.name, description: desc });
        if (nodeForm.level === 'chapters') return adminApi.addChapter(nodeForm.parentId, { title: v.name, description: desc });
        if (nodeForm.level === 'courses') return adminApi.addCourse(nodeForm.parentId, { title: v.name, description: desc });
        if (nodeForm.level === 'lessons') return adminApi.addLesson(nodeForm.parentId, { title: v.name, summary: desc, estimatedMinutes: v.minutes });
        throw new Error(`Unknown level ${nodeForm.level}`);
      }
      if (nodeForm.level === 'modules') return adminApi.updateModule(nodeForm.id, { title: v.name, description: desc });
      if (nodeForm.level === 'chapters') return adminApi.updateChapter(nodeForm.id, { title: v.name, description: desc });
      if (nodeForm.level === 'courses') return adminApi.updateCourse(nodeForm.id, { title: v.name, description: desc });
      if (nodeForm.level === 'lessons') return adminApi.updateLesson(nodeForm.id, { title: v.name, summary: desc, estimatedMinutes: v.minutes });
      throw new Error(`Unknown level ${nodeForm.level}`);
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
  const teacherList = teachers.data?.content ?? [];

  /** Swaps an element with its neighbour and sends the full new order. */
  const move = (parentPath: string, ids: number[], index: number, delta: number) => {
    const next = [...ids];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    run.mutate(() => adminApi.reorder(parentPath, next));
  };

  const setStatus = (status: CurriculumStatus) => run.mutate(() => adminApi.setCurriculumStatus(id, status).then(() => toast.success(t('editor.statusChanged', { status: curriculumStatusLabel(status).toLowerCase() }))));
  const assign = (teacherId: number | null) => run.mutate(() => (teacherId
    ? adminApi.assignTeacher(id, teacherId).then(() => toast.success(t('editor.teacherAssigned')))
    : adminApi.revokeTeacher(id).then(() => toast.success(t('editor.teacherRemoved')))));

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

      {/* the programme's two rules (changed in « Informations ») */}
      <div className="-mt-4 flex flex-wrap gap-2">
        <Badge variant={c.contentApprovalRequired ? 'amber' : 'green'}>{c.contentApprovalRequired ? t('editor.approvalOn') : t('editor.approvalOff')}</Badge>
        <Badge variant={c.openEnrollment ? 'green' : 'amber'}>{c.openEnrollment ? t('editor.enrollmentOpen') : t('editor.enrollmentApproved')}</Badge>
      </div>

      {/* one teacher writes the whole programme */}
      <section className={cn(cardClasses, 'flex flex-wrap items-center gap-4 p-5', !data.teacher && 'border-amber-300 bg-amber-50/50')}>
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><UserRound className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t('editor.programmeTeacher')}</p>
          <p className="text-sm text-slate-600">{t('editor.programmeTeacherHint')}</p>
        </div>
        <NativeSelect wrapperClassName="w-64 shrink-0" aria-label={t('editor.programmeTeacher')}
          value={data.teacher?.id ?? ''} onChange={(e) => assign(e.target.value ? Number(e.target.value) : null)}>
          <option value="">{t('editor.noTeacher')}</option>
          {data.teacher && !teacherList.some((x) => x.id === data.teacher!.id) && <option value={data.teacher.id}>{data.teacher.fullName}</option>}
          {teacherList.map((x) => <option key={x.id} value={x.id}>{x.fullName ?? x.email}</option>)}
        </NativeSelect>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        {data.semesters.map((s) => (
          <SemesterSection key={s.id} semester={s} addControlLink={`/teacher/exams?new=control&curriculum=${id}&semester=${s.number}`}
            onAddModule={() => setNodeForm({ mode: 'add', level: 'modules', parentId: s.id })}
            renderModule={(m, mi) => (
              <div key={m.id} className={cn('rounded-xl border border-brand-100 bg-brand-50/30 p-4', !m.active && 'opacity-70')}>
                <NodeHeader
                  title={m.title} label={t('editor.module')} active={m.active}
                  onUp={mi > 0 ? () => move(`semesters/${s.id}/modules`, s.modules.map((x) => x.id), mi, -1) : undefined}
                  onDown={mi < s.modules.length - 1 ? () => move(`semesters/${s.id}/modules`, s.modules.map((x) => x.id), mi, 1) : undefined}
                  onToggle={() => run.mutate(() => adminApi.setActive('modules', m.id, !m.active))}
                  onEdit={() => setNodeForm({ mode: 'edit', level: 'modules', id: m.id, name: m.title, description: m.description })}
                  onDelete={() => setToDelete({ level: 'modules', id: m.id, title: m.title })}
                />
                <div className="mt-3 space-y-3">
                  {m.chapters.map((ch, hi) => renderChapter(m, ch, hi))}
                  {m.chapters.length === 0 && <p className="text-sm text-slate-500">{t('editor.noChapters')}</p>}
                  <Button variant="outline" className="text-sm" onClick={() => setNodeForm({ mode: 'add', level: 'chapters', parentId: m.id })}>
                    <Plus className="size-4" /> {t('editor.addChapter')}
                  </Button>
                </div>
              </div>
            )}
          />
        ))}
      </div>

      <Modal open={editInfo} onClose={() => setEditInfo(false)} title={t('editor.infoTitle')} size="lg">
        <CurriculumForm
          initial={{ title: c.title, description: data.description, level: c.level, stream: c.stream, price: c.price, featured: c.featured,
            contentApprovalRequired: c.contentApprovalRequired, openEnrollment: c.openEnrollment }}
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

  /** A chapter of a module: its courses and lessons, and a menu to move it to another module. */
  function renderChapter(m: ModuleNode, ch: ChapterNode, hi: number) {
    const allModules = data!.semesters.flatMap((x) => x.modules.map((y) => ({ id: y.id, label: `S${x.number} · ${y.title}` })));
    return (
              <div key={ch.id} className={cn('rounded-xl border border-slate-200 bg-white p-4', !ch.active && 'opacity-70')}>
                <NodeHeader
                  title={ch.title} label={t('editor.chapter')} active={ch.active}
                  onUp={hi > 0 ? () => move(`modules/${m.id}/chapters`, m.chapters.map((x) => x.id), hi, -1) : undefined}
                  onDown={hi < m.chapters.length - 1 ? () => move(`modules/${m.id}/chapters`, m.chapters.map((x) => x.id), hi, 1) : undefined}
                  onToggle={() => run.mutate(() => adminApi.setActive('chapters', ch.id, !ch.active))}
                  onEdit={() => setNodeForm({ mode: 'edit', level: 'chapters', id: ch.id, name: ch.title, description: ch.description })}
                  onDelete={() => setToDelete({ level: 'chapters', id: ch.id, title: ch.title })}
                  extra={allModules.length > 1 && (
                    <NativeSelect wrapperClassName="w-40" className="py-1 text-xs" aria-label={t('editor.moveToModule')} title={t('editor.moveToModule')}
                      value={m.id} onChange={(e) => run.mutate(() => adminApi.moveChapter(ch.id, Number(e.target.value)))}>
                      {allModules.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                    </NativeSelect>
                  )}
                />
                <ChapterCounts chapter={ch} />
                <div className="mt-3 space-y-3 border-s-2 border-brand-100 ps-3">
                  {ch.courses.map((co, oi) => (
                    <div key={co.id} className={cn('rounded-lg bg-slate-50 p-3', !co.active && 'opacity-70')}>
                      <NodeHeader
                        title={co.title} label={t('editor.course')} active={co.active}
                        onUp={oi > 0 ? () => move(`chapters/${ch.id}/courses`, ch.courses.map((x) => x.id), oi, -1) : undefined}
                        onDown={oi < ch.courses.length - 1 ? () => move(`chapters/${ch.id}/courses`, ch.courses.map((x) => x.id), oi, 1) : undefined}
                        onToggle={() => run.mutate(() => adminApi.setActive('courses', co.id, !co.active))}
                        onEdit={() => setNodeForm({ mode: 'edit', level: 'courses', id: co.id, name: co.title, description: co.description })}
                        onDelete={() => setToDelete({ level: 'courses', id: co.id, title: co.title })}
                      />
                      <ul className="mt-2 divide-y divide-slate-200">
                        {co.lessons.map((l, li) => (
                          <LessonRow
                            key={l.id} lesson={l}
                            onUp={li > 0 ? () => move(`courses/${co.id}/lessons`, co.lessons.map((x) => x.id), li, -1) : undefined}
                            onDown={li < co.lessons.length - 1 ? () => move(`courses/${co.id}/lessons`, co.lessons.map((x) => x.id), li, 1) : undefined}
                            onToggle={() => run.mutate(() => adminApi.setActive('lessons', l.id, !l.active))}
                            onEdit={() => setNodeForm({ mode: 'edit', level: 'lessons', id: l.id, name: l.title, description: l.summary, minutes: l.estimatedMinutes })}
                            onDelete={() => setToDelete({ level: 'lessons', id: l.id, title: l.title })}
                          />
                        ))}
                      </ul>
                      <Button variant="ghost" className="mt-1 text-sm" onClick={() => setNodeForm({ mode: 'add', level: 'lessons', parentId: co.id })}>
                        <Plus className="size-4" /> {t('editor.addLesson')}
                      </Button>
                    </div>
                  ))}
                  <Button variant="ghost" className="text-sm" onClick={() => setNodeForm({ mode: 'add', level: 'courses', parentId: ch.id })}>
                    <Plus className="size-4" /> {t('editor.addCourse')}
                  </Button>
                </div>
              </div>
    );
  }
}

/** One of the two semesters: its modules (each with its chapters) and its contrôles. */
function SemesterSection({ semester: s, renderModule, onAddModule, addControlLink }: {
  semester: SemesterNode;
  addControlLink: string;
  renderModule: (module: ModuleNode, index: number) => ReactNode;
  onAddModule: () => void;
}) {
  const { t } = useTranslation(['admin', 'common']);
  return (
    <section className={cn(cardClasses, 'p-5')}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-extrabold">{t('common:outline.semester', { number: s.number })}</h2>
        <p className="text-sm text-slate-500">{t('common:count.modules', { count: s.modules.length })} · {t('common:count.controls', { count: s.controls })}</p>
      </div>
      <div className="mt-4 space-y-4">
        {s.modules.map(renderModule)}
        {s.modules.length === 0 && <p className="text-sm text-slate-500">{t('editor.noModules')}</p>}
        <Button variant="outline" className="text-sm" onClick={onAddModule}><Plus className="size-4" /> {t('editor.addModule')}</Button>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-violet-200 bg-violet-50/40 px-4 py-3">
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-bold tracking-wider text-violet-700 uppercase">{t('common:outline.controls')}</span>
          <span className="block text-sm text-slate-600">{s.controls > 0 ? t('common:count.controls', { count: s.controls }) : t('common:outline.noControls')}</span>
        </span>
        <Link to={addControlLink} className={buttonVariants({ variant: 'outline' })}><Plus className="size-4" /> {t('common:outline.addControl')}</Link>
      </div>
    </section>
  );
}

/** What the teacher has written for the chapter (all statuses). */
function ChapterCounts({ chapter: ch }: { chapter: ChapterNode }) {
  const { t } = useTranslation('common');
  return (
    <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
      <span>{t('count.quizzes', { count: ch.quizzes })}</span>
      <span>{t('count.exercises', { count: ch.exercises })}</span>
      <span>{t('count.series', { count: ch.series })}</span>
      <span>{t('count.tips', { count: ch.tips })}</span>
    </p>
  );
}

function NodeHeader({ title, label, active, onUp, onDown, onToggle, onEdit, onDelete, extra }: {
  title: string; label: string; active: boolean;
  onUp?: () => void; onDown?: () => void; onToggle: () => void; onEdit: () => void; onDelete: () => void; extra?: ReactNode;
}) {
  const { t } = useTranslation(['admin', 'common']);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold tracking-wide text-slate-400 uppercase">{label}</span>
      <h3 dir="auto" className="font-semibold">{title}</h3>
      {!active && <Badge variant="slate">{t('editor.inactive')}</Badge>}
      <Toolbar onUp={onUp} onDown={onDown} onToggle={onToggle} active={active} onEdit={onEdit} onDelete={onDelete}>{extra}</Toolbar>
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

function LessonRow({ lesson: l, onUp, onDown, onToggle, onEdit, onDelete }: {
  lesson: LessonNode;
  onUp?: () => void; onDown?: () => void; onToggle: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const { t } = useTranslation(['admin', 'common']);
  return (
    <li className={cn('flex flex-wrap items-center gap-3 py-2', !l.active && 'opacity-60')}>
      <div className="min-w-0 flex-1">
        <p dir="auto" className="truncate text-sm font-medium">{l.title}</p>
        <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {l.estimatedMinutes} min
          {l.available ? <Badge variant="green">{t('editor.publishedContent')}</Badge> : <Badge variant="slate">{t('editor.noPublishedContent')}</Badge>}
          {l.workingStatus && <ContentStatusBadge status={l.workingStatus} />}
          {!l.active && <Badge variant="slate">{t('editor.inactiveLesson')}</Badge>}
        </p>
      </div>
      <Toolbar onUp={onUp} onDown={onDown} onToggle={onToggle} active={l.active} onEdit={onEdit} onDelete={onDelete} />
    </li>
  );
}

const NODE_TITLES = {
  add: { modules: 'editor.addModuleTitle', chapters: 'editor.addChapterTitle', courses: 'editor.addCourseTitle', lessons: 'editor.addLessonTitle' },
  edit: { modules: 'editor.editModuleTitle', chapters: 'editor.editChapterTitle', courses: 'editor.editCourseTitle', lessons: 'editor.editLessonTitle' },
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
        <TextField label={t('common:labels.title')} value={name} maxLength={200} onChange={(e) => setName(e.target.value)} autoFocus />
        <TextAreaField label={isLesson ? t('editor.summary') : t('editor.descriptionOptional')} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        {isLesson && <TextField label={t('editor.minutes')} type="number" min={0} max={1000} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />}
        <InlineError message={error} />
      </div>
    </Modal>
  );
}
