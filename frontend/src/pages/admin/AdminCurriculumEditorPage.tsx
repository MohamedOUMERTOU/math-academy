import { useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Archive, ArrowDown, ArrowLeft, ArrowUp, BookOpen, ChevronRight, ClipboardCheck, Eye, EyeOff, FileText, FolderInput, ImageUp, Layers,
  MoreHorizontal, NotebookPen, Pencil, PlayCircle, Plus, Trash2, UserRound, type LucideIcon,
} from 'lucide-react';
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
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
  // the semester shown, kept in the address so it survives a reload
  const [params, setParams] = useSearchParams();
  const semesterNumber = Number(params.get('semestre')) || 1;
  // chapters are folded by default; the ids of the open ones
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  const toggleOpen = (chapterId: number) => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(chapterId)) next.delete(chapterId); else next.add(chapterId);
    return next;
  });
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
  const current = data.semesters.find((x) => x.number === semesterNumber) ?? data.semesters[0];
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
    <div className="space-y-6">
      <Link to="/admin/curricula" className={cn(buttonVariants({ variant: 'ghost' }), '-ms-3 text-sm')}><ArrowLeft className="size-4 rtl:-scale-x-100" /> {t('editor.allCurricula')}</Link>
      <PageHeader
        title={c.title}
        description={`${levelAndStream(c.level, c.stream)} · ${formatPrice(c.price)} · ${t('editor.enrolled', { count: data.enrolledStudents })}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CurriculumStatusBadge status={c.status} />
            {c.status !== 'PUBLISHED' && <Button onClick={() => setStatus('PUBLISHED')}>{t('editor.publish')}</Button>}
            <Button variant="outline" onClick={() => setEditInfo(true)}><Pencil className="size-4" /> {t('editor.info')}</Button>
            <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) run.mutate(() => adminApi.uploadThumbnail(id, f).then(() => toast.success(t('editor.imageUpdated'))));
              e.target.value = '';
            }} />
            {/* less frequent actions */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="px-2.5" aria-label={t('editor.more')} title={t('editor.more')}><MoreHorizontal className="size-4" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {c.status === 'PUBLISHED' && <DropdownMenuItem onSelect={() => setStatus('DRAFT')}><EyeOff /> {t('editor.unpublish')}</DropdownMenuItem>}
                {c.status !== 'ARCHIVED' && <DropdownMenuItem onSelect={() => setStatus('ARCHIVED')}><Archive /> {t('editor.archive')}</DropdownMenuItem>}
                <DropdownMenuItem onSelect={() => fileInput.current?.click()}><ImageUp /> {t('editor.image')}</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-red-600 data-[highlighted]:bg-red-50 data-[highlighted]:text-red-700"
                  onSelect={() => setToDelete({ level: 'curricula', id, title: c.title })}><Trash2 /> {t('common:buttons.delete')}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
      />

      {/* teacher and the programme's two rules (rules are changed in « Informations ») */}
      <section className={cn(cardClasses, 'flex flex-wrap items-center gap-x-6 gap-y-3 p-4', !data.teacher && 'border-amber-300 bg-amber-50/50')}>
        <label className="flex min-w-0 flex-[1_1_22rem] items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><UserRound className="size-5" aria-hidden /></span>
          <span className="shrink-0 text-sm font-semibold" title={t('editor.programmeTeacherHint')}>{t('editor.programmeTeacher')}</span>
          <NativeSelect wrapperClassName="min-w-0 flex-1 max-w-72" value={data.teacher?.id ?? ''}
            onChange={(e) => assign(e.target.value ? Number(e.target.value) : null)}>
            <option value="">{t('editor.noTeacher')}</option>
            {data.teacher && !teacherList.some((x) => x.id === data.teacher!.id) && <option value={data.teacher.id}>{data.teacher.fullName}</option>}
            {teacherList.map((x) => <option key={x.id} value={x.id}>{x.fullName ?? x.email}</option>)}
          </NativeSelect>
        </label>
        <div className="flex flex-wrap gap-2">
          <Badge variant={c.contentApprovalRequired ? 'amber' : 'green'}>{c.contentApprovalRequired ? t('editor.approvalOn') : t('editor.approvalOff')}</Badge>
          <Badge variant={c.openEnrollment ? 'green' : 'amber'}>{c.openEnrollment ? t('editor.enrollmentOpen') : t('editor.enrollmentApproved')}</Badge>
        </div>
      </section>

      <div>
        <div role="tablist" aria-label={t('editor.semesters')} className="flex gap-6 overflow-x-auto border-b border-slate-200">
          {data.semesters.map((s) => {
            const selected = s.number === current?.number;
            const emptySemester = s.modules.length === 0 && s.controls === 0;
            return (
              <button key={s.id} type="button" role="tab" aria-selected={selected}
                onClick={() => setParams((p) => { p.set('semestre', String(s.number)); return p; }, { replace: true })}
                className={cn('-mb-px flex min-h-12 shrink-0 items-center gap-2 border-b-[3px] px-1 text-[15px] font-semibold transition',
                  selected ? 'border-brand-600 text-brand-800' : 'border-transparent text-slate-500 hover:text-slate-800')}>
                {t('common:outline.semester', { number: s.number })}
                <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', selected ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-600')}>
                  {emptySemester ? t('editor.emptySemester')
                    : `${t('common:count.modules', { count: s.modules.length })} · ${t('common:count.controls', { count: s.controls })}`}
                </span>
              </button>
            );
          })}
        </div>
        <Legend />
        {current && [current].map((s) => (
          <SemesterSection key={s.id} semester={s} addControlLink={`/teacher/exams?new=control&curriculum=${id}&semester=${s.number}`}
            onAddModule={() => setNodeForm({ mode: 'add', level: 'modules', parentId: s.id })}
            renderModule={(m, mi) => (
              <div key={m.id} className={cn(!m.active && 'opacity-60')}>
                <NodeRow
                  kind="module" title={m.title} active={m.active} className="border-b border-slate-100 pb-2"
                  titleClassName="text-base font-bold text-brand-800"
                  onUp={mi > 0 ? () => move(`semesters/${s.id}/modules`, s.modules.map((x) => x.id), mi, -1) : undefined}
                  onDown={mi < s.modules.length - 1 ? () => move(`semesters/${s.id}/modules`, s.modules.map((x) => x.id), mi, 1) : undefined}
                  onToggle={() => run.mutate(() => adminApi.setActive('modules', m.id, !m.active))}
                  onEdit={() => setNodeForm({ mode: 'edit', level: 'modules', id: m.id, name: m.title, description: m.description })}
                  onDelete={() => setToDelete({ level: 'modules', id: m.id, title: m.title })}
                />
                <div className="mt-2 space-y-2">
                  {m.chapters.map((ch, hi) => renderChapter(m, ch, hi))}
                  {m.chapters.length === 0 && <p className="px-1 text-sm text-slate-500">{t('editor.noChapters')}</p>}
                  <AddButton onClick={() => setNodeForm({ mode: 'add', level: 'chapters', parentId: m.id })}>{t('editor.addChapter')}</AddButton>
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

  /** A chapter of a module, folded by default: its courses and lessons show when it is opened. */
  function renderChapter(m: ModuleNode, ch: ChapterNode, hi: number) {
    const otherModules = data!.semesters.flatMap((x) => x.modules.map((y) => ({ id: y.id, label: `S${x.number} · ${y.title}` })))
      .filter((x) => x.id !== m.id);
    const isOpen = open.has(ch.id);
    const lessonCount = ch.courses.reduce((n, co) => n + co.lessons.length, 0);
    return (
      <div key={ch.id} className={cn('rounded-xl border border-slate-200 bg-white', !ch.active && 'opacity-60')}>
        <NodeRow
          className="px-3 py-2"
          title={
            <button type="button" onClick={() => toggleOpen(ch.id)} aria-expanded={isOpen}
              className="flex min-w-0 flex-1 items-center gap-2 text-start hover:text-brand-700">
              <ChevronRight className={cn('size-4 shrink-0 text-slate-400 transition-transform rtl:-scale-x-100', isOpen && 'rotate-90 rtl:rotate-90')} aria-hidden />
              <TypeIcon kind="chapter" />
              <span dir="auto" className="min-w-0 truncate font-semibold">{hi + 1}. {ch.title}</span>
              <span className="shrink-0 text-xs font-normal text-slate-500">
                · {t('common:count.courses', { count: ch.courses.length })} · {t('common:count.lessons', { count: lessonCount })}
              </span>
            </button>
          }
          active={ch.active}
          onUp={hi > 0 ? () => move(`modules/${m.id}/chapters`, m.chapters.map((x) => x.id), hi, -1) : undefined}
          onDown={hi < m.chapters.length - 1 ? () => move(`modules/${m.id}/chapters`, m.chapters.map((x) => x.id), hi, 1) : undefined}
          onToggle={() => run.mutate(() => adminApi.setActive('chapters', ch.id, !ch.active))}
          onEdit={() => setNodeForm({ mode: 'edit', level: 'chapters', id: ch.id, name: ch.title, description: ch.description })}
          onDelete={() => setToDelete({ level: 'chapters', id: ch.id, title: ch.title })}
          moveTargets={otherModules.length > 0 ? { label: t('editor.moveToModule'), options: otherModules,
            onPick: (moduleId) => run.mutate(() => adminApi.moveChapter(ch.id, moduleId)) } : undefined}
        />
        {isOpen && (
          <div className="space-y-3 border-t border-slate-100 px-3 pt-2 pb-3">
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-900">
              <span className="min-w-0 flex-[1_1_14rem]">{t('editor.chapterContentHint')}<ChapterCounts chapter={ch} /></span>
              <Link to={`/teacher/chapters/${ch.id}`} className={cn(buttonVariants(), 'bg-sky-700 text-sm hover:bg-sky-800')}>
                <NotebookPen className="size-4" /> {t('editor.manageContent')}
              </Link>
            </div>
            {ch.courses.map((co, oi) => (
              <div key={co.id} className={cn(!co.active && 'opacity-60')}>
                <NodeRow
                  kind="course" title={co.title} active={co.active} titleClassName="text-sm font-semibold"
                  onUp={oi > 0 ? () => move(`chapters/${ch.id}/courses`, ch.courses.map((x) => x.id), oi, -1) : undefined}
                  onDown={oi < ch.courses.length - 1 ? () => move(`chapters/${ch.id}/courses`, ch.courses.map((x) => x.id), oi, 1) : undefined}
                  onToggle={() => run.mutate(() => adminApi.setActive('courses', co.id, !co.active))}
                  onEdit={() => setNodeForm({ mode: 'edit', level: 'courses', id: co.id, name: co.title, description: co.description })}
                  onDelete={() => setToDelete({ level: 'courses', id: co.id, title: co.title })}
                />
                <ul className="ms-2 border-s-2 border-slate-100 ps-3">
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
                  <li><AddButton onClick={() => setNodeForm({ mode: 'add', level: 'lessons', parentId: co.id })}>{t('editor.addLesson')}</AddButton></li>
                </ul>
              </div>
            ))}
            <AddButton onClick={() => setNodeForm({ mode: 'add', level: 'courses', parentId: ch.id })}>{t('editor.addCourse')}</AddButton>
          </div>
        )}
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
    <section role="tabpanel" className={cn(cardClasses, 'mt-4 p-5')}>
      <h2 className="sr-only">{t('common:outline.semester', { number: s.number })}</h2>
      <div className="space-y-5">
        {s.modules.map(renderModule)}
        {s.modules.length === 0 && <p className="text-sm text-slate-500">{t('editor.noModules')}</p>}
        <Button variant="outline" className="text-sm" onClick={onAddModule}><Plus className="size-4" /> {t('editor.addModule')}</Button>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
        <TypeIcon kind="control" size="lg" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{t('common:outline.controls')}</span>
          <span className="block text-xs text-slate-500">{s.controls > 0 ? t('common:count.controls', { count: s.controls }) : t('common:outline.noControls')}</span>
        </span>
        <Link to={addControlLink} className={cn(buttonVariants({ variant: 'ghost' }), 'text-sm text-violet-700')}><Plus className="size-4" /> {t('common:outline.addControl')}</Link>
      </div>
    </section>
  );
}

/** What the teacher has written for the chapter (all statuses); only what exists. */
function ChapterCounts({ chapter: ch }: { chapter: ChapterNode }) {
  const { t } = useTranslation('common');
  const parts = [
    ch.quizzes > 0 && t('count.quizzes', { count: ch.quizzes }),
    ch.exercises > 0 && t('count.exercises', { count: ch.exercises }),
    ch.series > 0 && t('count.series', { count: ch.series }),
    ch.tips > 0 && t('count.tips', { count: ch.tips }),
  ].filter(Boolean);
  if (parts.length === 0) return null;
  return <span className="block text-xs text-sky-800/80">{parts.join(' · ')}</span>;
}

function AddButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-brand-700 hover:bg-brand-50">
      <Plus className="size-4" aria-hidden /> {children}
    </button>
  );
}

type Kind = 'module' | 'chapter' | 'course' | 'control';

/** Each kind of element has its icon and colour, the same in the tree and in the legend. */
const KINDS: Record<Kind, { icon: LucideIcon; tone: string; label: string }> = {
  module: { icon: Layers, tone: 'bg-brand-50 text-brand-700', label: 'editor.module' },
  chapter: { icon: BookOpen, tone: 'bg-sky-50 text-sky-700', label: 'editor.chapter' },
  course: { icon: FileText, tone: 'bg-teal-50 text-teal-700', label: 'editor.course' },
  control: { icon: ClipboardCheck, tone: 'bg-violet-50 text-violet-700', label: 'common:outline.controls' },
};

function TypeIcon({ kind, size = 'md' }: { kind: Kind; size?: 'sm' | 'md' | 'lg' }) {
  const { t } = useTranslation(['admin', 'common']);
  const k = KINDS[kind];
  const Icon = k.icon;
  return (
    <span title={t(k.label as never)} className={cn('grid shrink-0 place-items-center rounded-lg', k.tone,
      size === 'sm' ? 'size-6' : size === 'lg' ? 'size-9' : 'size-7')}>
      <Icon className={size === 'lg' ? 'size-5' : 'size-4'} aria-hidden />
    </span>
  );
}

/** What the icons mean, and how the administrator writes content. */
function Legend() {
  const { t } = useTranslation(['admin', 'common']);
  return (
    <div className="mt-3 space-y-2">
      <p className="rounded-xl bg-brand-50/70 px-3 py-2 text-sm text-ink-900">{t('editor.adminContentNote')}</p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600">
        {(['module', 'chapter', 'course'] as Kind[]).map((k) => (
          <li key={k} className="flex items-center gap-1.5"><TypeIcon kind={k} size="sm" /> {t(KINDS[k].label as never)}</li>
        ))}
        <li className="flex items-center gap-1.5"><PlayCircle className="size-[18px] text-emerald-600" aria-hidden /> {t('editor.legendPublished')}</li>
        <li className="flex items-center gap-1.5"><PlayCircle className="size-[18px] text-slate-400" aria-hidden /> {t('editor.legendNotPublished')}</li>
        <li className="flex items-center gap-1.5"><TypeIcon kind="control" size="sm" /> {t('common:outline.controls')}</li>
      </ul>
    </div>
  );
}

/** A line of the tree: the icon of its kind, the title, and one « ⋯ » menu holding every action. */
function NodeRow({ kind, title, titleClassName, active, className, ...actions }: {
  kind?: Kind; title: ReactNode; titleClassName?: string; active: boolean; className?: string;
} & ActionProps) {
  const { t } = useTranslation(['admin', 'common']);
  return (
    <div className={cn('flex items-center gap-2', className)}>
      {kind && <TypeIcon kind={kind} />}
      {typeof title === 'string' ? <h3 dir="auto" className={cn('min-w-0 flex-1 truncate', titleClassName)}>{title}</h3> : title}
      {!active && <Badge variant="slate">{t('editor.inactive')}</Badge>}
      <ActionsMenu active={active} {...actions} />
    </div>
  );
}

type ActionProps = {
  onUp?: () => void; onDown?: () => void; onToggle: () => void; onEdit: () => void; onDelete: () => void;
  moveTargets?: { label: string; options: { id: number; label: string }[]; onPick: (id: number) => void };
  /** Lessons: the page where its content is written. */
  contentLink?: string;
};

function ActionsMenu({ active, onUp, onDown, onToggle, onEdit, onDelete, moveTargets, contentLink }: ActionProps & { active: boolean }) {
  const { t } = useTranslation(['admin', 'common']);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="ms-auto size-8 shrink-0 p-0" aria-label={t('editor.more')} title={t('editor.more')}>
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        {contentLink && (
          <DropdownMenuItem asChild className="font-semibold text-brand-800"><Link to={contentLink}><NotebookPen /> {t('editor.writeContent')}</Link></DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={onEdit}><Pencil /> {contentLink ? t('editor.rename') : t('common:buttons.edit')}</DropdownMenuItem>
        <DropdownMenuItem disabled={!onUp} onSelect={onUp}><ArrowUp /> {t('common:buttons.moveUp')}</DropdownMenuItem>
        <DropdownMenuItem disabled={!onDown} onSelect={onDown}><ArrowDown /> {t('common:buttons.moveDown')}</DropdownMenuItem>
        <DropdownMenuItem onSelect={onToggle}>{active ? <EyeOff /> : <Eye />} {active ? t('editor.deactivate') : t('editor.activate')}</DropdownMenuItem>
        {moveTargets && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{moveTargets.label}</DropdownMenuLabel>
            {moveTargets.options.map((o) => (
              <DropdownMenuItem key={o.id} onSelect={() => moveTargets.onPick(o.id)}><FolderInput /> {o.label}</DropdownMenuItem>
            ))}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-red-600 data-[highlighted]:bg-red-50 data-[highlighted]:text-red-700" onSelect={onDelete}>
          <Trash2 /> {t('common:buttons.delete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function LessonRow({ lesson: l, ...actions }: { lesson: LessonNode } & ActionProps) {
  const { t } = useTranslation(['admin', 'common']);
  return (
    <li className={cn('flex items-center gap-2 py-1', !l.active && 'opacity-60')}>
      <PlayCircle className={cn('size-[18px] shrink-0', l.available ? 'text-emerald-600' : 'text-slate-400')}
        aria-label={l.available ? t('editor.publishedContent') : t('editor.noPublishedContent')} />
      <span dir="auto" className="min-w-0 flex-1 truncate text-sm">{l.title}</span>
      {l.workingStatus && <ContentStatusBadge status={l.workingStatus} />}
      {!l.active && <Badge variant="slate">{t('editor.inactiveLesson')}</Badge>}
      <span className="shrink-0 text-xs text-slate-400">{l.estimatedMinutes} min</span>
      <Link to={`/teacher/lessons/${l.id}`} title={t('editor.writeContent')}
        className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-2.5 text-xs font-semibold text-brand-800 hover:bg-brand-100">
        <NotebookPen className="size-3.5" aria-hidden /><span className="hidden sm:inline">{t('editor.writeContent')}</span>
      </Link>
      <ActionsMenu active={l.active} contentLink={`/teacher/lessons/${l.id}`} {...actions} />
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
