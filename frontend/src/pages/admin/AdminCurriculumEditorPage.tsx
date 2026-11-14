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
import { CURRICULUM_STATUS_LABELS, formatPrice, levelAndStream } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { CurriculumStatus, LessonNode } from '@/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { NativeSelect } from '@/components/ui/native-select';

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
    onSuccess: () => { toast.success('Programme mis à jour'); setEditInfo(false); refresh(); },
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
    onSuccess: () => { toast.success('Enregistré'); setNodeForm(null); refresh(); },
  });
  const remove = useMutation({
    mutationFn: async (t: { level: StructureLevel | 'curricula'; id: number }) => {
      if (t.level === 'curricula') await adminApi.deleteCurriculum(t.id);
      else await adminApi.remove(t.level, t.id);
    },
    onSuccess: (_, t) => {
      toast.success('Supprimé');
      if (t.level === 'curricula') navigate('/admin/curricula');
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

  const setStatus = (status: CurriculumStatus) => run.mutate(() => adminApi.setCurriculumStatus(id, status).then(() => toast.success(`Programme : ${CURRICULUM_STATUS_LABELS[status].toLowerCase()}`)));

  return (
    <div className="space-y-8">
      <Link to="/admin/curricula" className={cn(buttonVariants({ variant: 'ghost' }), '-ml-3 text-sm')}><ArrowLeft className="size-4" /> Tous les programmes</Link>
      <PageHeader
        title={c.title}
        description={`${levelAndStream(c.level, c.stream)} · ${formatPrice(c.price)} · ${data.enrolledStudents} élève(s) inscrit(s)`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CurriculumStatusBadge status={c.status} />
            {c.status !== 'PUBLISHED' && <Button onClick={() => setStatus('PUBLISHED')}>Publier</Button>}
            {c.status === 'PUBLISHED' && <Button variant="outline" onClick={() => setStatus('DRAFT')}>Dépublier</Button>}
            {c.status !== 'ARCHIVED' && <Button variant="outline" onClick={() => setStatus('ARCHIVED')}>Archiver</Button>}
            <Button variant="outline" onClick={() => setEditInfo(true)}><Pencil className="size-4" /> Informations</Button>
            <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) run.mutate(() => adminApi.uploadThumbnail(id, f).then(() => toast.success('Image mise à jour')));
              e.target.value = '';
            }} />
            <Button variant="outline" onClick={() => fileInput.current?.click()}><ImageUp className="size-4" /> Image</Button>
            <Button variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setToDelete({ level: 'curricula', id, title: c.title })}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        }
      />

      {data.categories.length === 0 && <p className="text-sm text-slate-500">Commencez par ajouter une catégorie (ex. Algèbre, Géométrie, Analyse).</p>}

      <div className="space-y-6">
        {data.categories.map((ca, ci) => (
          <section key={ca.id} className={cn(cardClasses, 'p-5', !ca.active && 'opacity-70')}>
            <NodeHeader
              title={ca.name} label="Catégorie" active={ca.active} big
              onUp={ci > 0 ? () => move(`curricula/${id}/categories`, data.categories.map((x) => x.id), ci, -1) : undefined}
              onDown={ci < data.categories.length - 1 ? () => move(`curricula/${id}/categories`, data.categories.map((x) => x.id), ci, 1) : undefined}
              onToggle={() => run.mutate(() => adminApi.setActive('categories', ca.id, !ca.active))}
              onEdit={() => setNodeForm({ mode: 'edit', level: 'categories', id: ca.id, name: ca.name, description: ca.description })}
              onDelete={() => setToDelete({ level: 'categories', id: ca.id, title: ca.name })}
            />
            <div className="mt-4 space-y-4 border-l-2 border-brand-100 pl-4">
              {ca.chapters.map((ch, hi) => (
                <div key={ch.id} className={cn('rounded-xl border border-slate-200 p-4', !ch.active && 'opacity-70')}>
                  <NodeHeader
                    title={ch.title} label="Chapitre" active={ch.active}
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
                          ? adminApi.assignTeacher(l.id, teacherId).then(() => toast.success('Enseignant attribué'))
                          : adminApi.revokeTeacher(l.id).then(() => toast.success('Enseignant retiré'))))}
                      />
                    ))}
                  </ul>
                  <Button variant="ghost" className="mt-2 text-sm" onClick={() => setNodeForm({ mode: 'add', level: 'lessons', parentId: ch.id })}>
                    <Plus className="size-4" /> Ajouter une leçon
                  </Button>
                </div>
              ))}
              <Button variant="ghost" className="text-sm" onClick={() => setNodeForm({ mode: 'add', level: 'chapters', parentId: ca.id })}>
                <Plus className="size-4" /> Ajouter un chapitre
              </Button>
            </div>
          </section>
        ))}
        <Button variant="outline" onClick={() => setNodeForm({ mode: 'add', level: 'categories', parentId: id })}>
          <Plus className="size-4" /> Ajouter une catégorie
        </Button>
      </div>

      <Modal open={editInfo} onClose={() => setEditInfo(false)} title="Informations du programme" size="lg">
        <CurriculumForm
          initial={{ title: c.title, description: data.description, level: c.level, stream: c.stream, price: c.price, featured: c.featured }}
          submitLabel="Enregistrer" submitting={updateInfo.isPending} error={updateInfo.error ? errorMessage(updateInfo.error) : null}
          onSubmit={(b) => updateInfo.mutate(b)}
        />
      </Modal>
      {nodeForm && (
        <NodeModal form={nodeForm} saving={saveNode.isPending} error={saveNode.error ? errorMessage(saveNode.error) : null}
          onClose={() => setNodeForm(null)} onSave={(v) => saveNode.mutate(v)} />
      )}
      <ConfirmDialog
        open={toDelete != null}
        title="Supprimer cet élément ?"
        message={`« ${toDelete?.title} » et tout son contenu disparaîtront du programme. La progression des élèves est conservée.`}
        confirmLabel="Supprimer"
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
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold tracking-wide text-slate-400 uppercase">{label}</span>
      <h3 className={cn('font-semibold', big && 'text-lg font-bold')}>{title}</h3>
      {!active && <Badge variant="slate">Inactif</Badge>}
      <Toolbar onUp={onUp} onDown={onDown} onToggle={onToggle} active={active} onEdit={onEdit} onDelete={onDelete} />
    </div>
  );
}

function Toolbar({ onUp, onDown, onToggle, active, onEdit, onDelete, children }: {
  onUp?: () => void; onDown?: () => void; onToggle: () => void; active: boolean; onEdit: () => void; onDelete: () => void; children?: ReactNode;
}) {
  return (
    <div className="ml-auto flex items-center gap-1">
      {children}
      <Button variant="ghost" className="p-1.5" disabled={!onUp} onClick={onUp} aria-label="Monter"><ArrowUp className="size-4" /></Button>
      <Button variant="ghost" className="p-1.5" disabled={!onDown} onClick={onDown} aria-label="Descendre"><ArrowDown className="size-4" /></Button>
      <Button variant="ghost" className="p-1.5" onClick={onToggle} aria-label={active ? 'Désactiver' : 'Activer'} title={active ? 'Désactiver' : 'Activer'}>
        {active ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
      </Button>
      <Button variant="ghost" className="p-1.5" onClick={onEdit} aria-label="Modifier"><Pencil className="size-4" /></Button>
      <Button variant="ghost" className="p-1.5 text-red-600 hover:bg-red-50" onClick={onDelete} aria-label="Supprimer"><Trash2 className="size-4" /></Button>
    </div>
  );
}

function LessonRow({ lesson: l, teachers, onUp, onDown, onToggle, onEdit, onDelete, onAssign }: {
  lesson: LessonNode;
  teachers: { id: number; fullName: string | null; email: string | null }[];
  onUp?: () => void; onDown?: () => void; onToggle: () => void; onEdit: () => void; onDelete: () => void;
  onAssign: (teacherId: number | null) => void;
}) {
  return (
    <li className={cn('flex flex-wrap items-center gap-3 py-2.5', !l.active && 'opacity-60')}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{l.title}</p>
        <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {l.estimatedMinutes} min
          {l.available ? <Badge variant="green">Contenu publié</Badge> : <Badge variant="slate">Pas de contenu publié</Badge>}
          {l.workingStatus && <ContentStatusBadge status={l.workingStatus} />}
          {!l.active && <Badge variant="slate">Inactive</Badge>}
        </p>
      </div>
      <NativeSelect
        wrapperClassName="w-52 shrink-0"
        className={cn('py-1.5 text-xs', !l.teacher && 'border-amber-300 bg-amber-50')}
        aria-label={`Enseignant de ${l.title}`}
        value={l.teacher?.id ?? ''}
        onChange={(e) => onAssign(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">— Aucun enseignant —</option>
        {l.teacher && !teachers.some((t) => t.id === l.teacher!.id) && <option value={l.teacher.id}>{l.teacher.fullName}</option>}
        {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName ?? t.email}</option>)}
      </NativeSelect>
      <Toolbar onUp={onUp} onDown={onDown} onToggle={onToggle} active={l.active} onEdit={onEdit} onDelete={onDelete} />
    </li>
  );
}

function NodeModal({ form, saving, error, onClose, onSave }: {
  form: NodeForm; saving: boolean; error: string | null; onClose: () => void;
  onSave: (v: { name: string; description: string; minutes: number }) => void;
}) {
  const isLesson = form.level === 'lessons';
  const noun = form.level === 'categories' ? 'une catégorie' : form.level === 'chapters' ? 'un chapitre' : 'une leçon';
  const [name, setName] = useState(form.mode === 'edit' ? form.name : '');
  const [description, setDescription] = useState(form.mode === 'edit' ? form.description ?? '' : '');
  const [minutes, setMinutes] = useState(form.mode === 'edit' ? form.minutes ?? 30 : 30);
  return (
    <Modal open onClose={onClose} title={`${form.mode === 'add' ? 'Ajouter' : 'Modifier'} ${noun}`}
      footer={<>
        <Button variant="outline" onClick={onClose}>Annuler</Button>
        <Button disabled={!name.trim() || saving} onClick={() => onSave({ name: name.trim(), description: description.trim(), minutes })}>
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </>}>
      <div className="space-y-4">
        <TextField label={form.level === 'categories' ? 'Nom' : 'Titre'} value={name} maxLength={200} onChange={(e) => setName(e.target.value)} autoFocus />
        <TextAreaField label={isLesson ? 'Résumé (facultatif)' : 'Description (facultative)'} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        {isLesson && <TextField label="Durée estimée (minutes)" type="number" min={0} max={1000} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />}
        <InlineError message={error} />
      </div>
    </Modal>
  );
}
