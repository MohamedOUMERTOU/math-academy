import { useRef, useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileText, FileUp, MessageSquareWarning, Pencil, Plus, Send, Trash2, Undo2 } from 'lucide-react';
import { qk, useTeacherCurricula, useTeacherExams } from '@/hooks/queries';
import { teacherApi } from '@/services/teacherApi';
import { errorMessage } from '@/services/api';
import { ContentStatusBadge } from '@/components/StatusBadges';
import { ExamFileButton } from '@/components/ExamFileButton';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState, InlineError } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SelectField, TextField } from '@/components/ui/FormField';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { EXAM_KIND_LABELS, EXAM_SESSION_LABELS, formatBytes, levelAndStream } from '@/utils/format';
import type { CurriculumRef, Exam, ExamKind, ExamRequest, ExamSession } from '@/types';
import { Button } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const THIS_YEAR = new Date().getFullYear();

/**
 * Past national (2ème Bac) and regional (1ère Bac) exams of the curricula the teacher works in: paper and solution
 * as PDF, optional video solution. Like lesson content, they are published after an administrator's review.
 */
export function TeacherExamsPage() {
  const exams = useTeacherExams();
  const curricula = useTeacherCurricula();
  const [editing, setEditing] = useState<Exam | 'new' | null>(null);
  const [toDelete, setToDelete] = useState<Exam | null>(null);
  const toast = useToast();
  const queryClient = useQueryClient();
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: qk.teacherExams });
    void queryClient.invalidateQueries({ queryKey: ['curricula', 'exams'] });
  };
  const onError = (e: unknown) => toast.error(errorMessage(e));

  const action = useMutation({
    mutationFn: ({ exam, kind }: { exam: Exam; kind: 'submit' | 'withdraw' }) =>
      kind === 'submit' ? teacherApi.submitExam(exam.id) : teacherApi.withdrawExam(exam.id),
    onSuccess: (x) => {
      toast.success(x.status === 'PUBLISHED' ? 'Examen publié' : x.status === 'PENDING' ? 'Examen soumis pour validation' : 'Retour au brouillon');
      refresh();
    },
    onError,
  });
  const upload = useMutation({
    mutationFn: ({ exam, part, file }: { exam: Exam; part: 'subject' | 'solution'; file: File }) => teacherApi.uploadExamFile(exam.id, part, file),
    onSuccess: () => { toast.success('Fichier enregistré'); refresh(); },
    onError,
  });
  const remove = useMutation({
    mutationFn: (exam: Exam) => teacherApi.deleteExam(exam.id),
    onSuccess: () => { toast.success('Examen supprimé'); refresh(); },
    onError,
    onSettled: () => setToDelete(null),
  });

  if (exams.isLoading || curricula.isLoading) return <PageSpinner />;
  if (exams.error) return <ErrorState error={exams.error} onRetry={() => exams.refetch()} />;
  const list = exams.data ?? [];
  const canCreate = (curricula.data?.length ?? 0) > 0;

  return (
    <div>
      <PageHeader
        title="Examens nationaux"
        description="Ajoutez les sujets des examens nationaux et régionaux des années précédentes, avec leur corrigé. Ils sont publiés après validation."
        actions={<Button disabled={!canCreate} onClick={() => setEditing('new')}><Plus className="size-4" /> Nouvel examen</Button>}
      />
      {!canCreate && <p className="mb-6 text-sm text-slate-500">Vous pourrez ajouter des examens dès qu’une leçon d’un programme vous sera attribuée.</p>}
      {list.length === 0 ? (
        <EmptyState icon={FileText} title="Aucun examen" description="Commencez par l’examen national de l’an dernier, session normale." />
      ) : (
        <ul className="space-y-4">
          {list.map((exam) => (
            <li key={exam.id} className={cn(cardClasses, 'p-5')}>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={exam.kind === 'NATIONAL' ? 'blue' : 'violet'}>{EXAM_KIND_LABELS[exam.kind]}</Badge>
                <Badge variant={exam.session === 'NORMAL' ? 'green' : 'amber'}>{EXAM_SESSION_LABELS[exam.session]}</Badge>
                <ContentStatusBadge status={exam.status} />
              </div>
              <p className="mt-2 text-lg font-semibold">{exam.title}</p>
              <p className="text-sm text-slate-500">{exam.curriculumTitle}</p>
              {exam.status === 'REJECTED' && exam.reviewComment && (
                <p className="mt-2 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-800">
                  <MessageSquareWarning className="mt-0.5 size-4 shrink-0" /> {exam.reviewComment}
                </p>
              )}
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <FileSlot label="Sujet (PDF)" filename={exam.subjectFilename} size={exam.subjectSizeBytes} locked={exam.status === 'PENDING'}
                  onFile={(file) => upload.mutate({ exam, part: 'subject', file })} open={<ExamFileButton examId={exam.id} part="subject" label="Ouvrir" disabled={!exam.subjectFilename} />} />
                <FileSlot label="Corrigé (PDF)" filename={exam.solutionFilename} size={exam.solutionSizeBytes} locked={exam.status === 'PENDING'}
                  onFile={(file) => upload.mutate({ exam, part: 'solution', file })} open={<ExamFileButton examId={exam.id} part="solution" label="Ouvrir" disabled={!exam.solutionFilename} />} />
              </div>
              {exam.solutionVideoUrl && <p className="mt-3 truncate text-sm text-slate-600">Correction vidéo : <a className="link" href={exam.solutionVideoUrl} target="_blank" rel="noopener noreferrer">{exam.solutionVideoUrl}</a></p>}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                {exam.status !== 'PENDING' && (
                  <Button variant="ghost" className="px-2 py-1 text-sm" onClick={() => setEditing(exam)}><Pencil className="size-4" /> Modifier</Button>
                )}
                {(exam.status === 'DRAFT' || exam.status === 'REJECTED') && (
                  <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={!exam.subjectFilename || action.isPending}
                    onClick={() => action.mutate({ exam, kind: 'submit' })}><Send className="size-4" /> Soumettre</Button>
                )}
                {exam.status === 'PENDING' && (
                  <Button variant="ghost" className="px-2 py-1 text-sm" onClick={() => action.mutate({ exam, kind: 'withdraw' })}><Undo2 className="size-4" /> Retirer</Button>
                )}
                {exam.status !== 'PENDING' && (
                  <Button variant="ghost" className="px-2 py-1 text-sm text-red-600 hover:bg-red-50" onClick={() => setToDelete(exam)}><Trash2 className="size-4" /> Supprimer</Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <ExamModal exam={editing === 'new' ? null : editing} curricula={curricula.data ?? []} onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); refresh(); }} />
      )}
      <ConfirmDialog
        open={toDelete != null}
        title="Supprimer cet examen ?"
        message={`« ${toDelete?.title} » ne sera plus visible.`}
        confirmLabel="Supprimer"
        loading={remove.isPending}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

function FileSlot({ label, filename, size, locked, onFile, open }: {
  label: string; filename: string | null; size: number | null; locked: boolean; onFile: (file: File) => void; open: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
      <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-1 truncate text-sm">{filename ? <>{filename} <span className="text-slate-400">{formatBytes(size)}</span></> : <span className="text-slate-400">Aucun fichier</span>}</p>
      <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) onFile(f);
        e.target.value = '';
      }} />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={locked} onClick={() => input.current?.click()}>
          <FileUp className="size-4" /> {filename ? 'Remplacer' : 'Ajouter'}
        </Button>
        {filename && open}
      </div>
    </div>
  );
}

function ExamModal({ exam, curricula, onClose, onSaved }: {
  exam: Exam | null;
  curricula: CurriculumRef[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [curriculumId, setCurriculumId] = useState<number>(exam?.curriculumId ?? curricula[0]?.id ?? 0);
  const [form, setForm] = useState<ExamRequest>({
    kind: exam?.kind ?? 'NATIONAL',
    year: exam?.year ?? THIS_YEAR - 1,
    session: exam?.session ?? 'NORMAL',
    title: exam?.customTitle ?? '',
    solutionVideoUrl: exam?.solutionVideoUrl ?? '',
  });
  const save = useMutation({
    mutationFn: () => (exam ? teacherApi.updateExam(exam.id, form) : teacherApi.createExam(curriculumId, form)),
    onSuccess: onSaved,
  });
  return (
    <Modal open onClose={onClose} title={exam ? 'Modifier l’examen' : 'Nouvel examen'}
      description="Les fichiers PDF (sujet et corrigé) s’ajoutent ensuite depuis la liste."
      footer={<>
        <Button variant="outline" onClick={onClose}>Annuler</Button>
        <Button disabled={save.isPending || !curriculumId} onClick={() => save.mutate()}>
          {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </>}>
      <div className="space-y-4">
        {!exam && (
          <SelectField label="Programme" value={curriculumId} onChange={(e) => setCurriculumId(Number(e.target.value))}>
            {curricula.map((c) => <option key={c.id} value={c.id}>{c.title} — {levelAndStream(c.level, c.stream)}</option>)}
          </SelectField>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField label="Type" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as ExamKind })}>
            <option value="NATIONAL">National</option><option value="REGIONAL">Régional</option>
          </SelectField>
          <TextField label="Année" type="number" min={1990} max={2100} value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} />
          <SelectField label="Session" value={form.session} onChange={(e) => setForm({ ...form, session: e.target.value as ExamSession })}>
            <option value="NORMAL">Normale</option><option value="MAKEUP">Rattrapage</option>
          </SelectField>
        </div>
        <TextField label="Titre (facultatif)" placeholder="Généré automatiquement : Examen national 2024 – session normale"
          value={form.title ?? ''} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <TextField label="Lien de la correction vidéo (facultatif)" placeholder="https://www.youtube.com/watch?v=…"
          value={form.solutionVideoUrl ?? ''} onChange={(e) => setForm({ ...form, solutionVideoUrl: e.target.value })} />
        <InlineError message={save.error ? errorMessage(save.error) : null} />
      </div>
    </Modal>
  );
}
