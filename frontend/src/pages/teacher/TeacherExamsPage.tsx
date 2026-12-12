import { useSearchParams } from 'react-router-dom';
import { useRef, useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileText, FileUp, ListOrdered, MessageSquareWarning, Pencil, Plus, Send, Trash2, Undo2 } from 'lucide-react';
import { qk, useTeacherChapters, useTeacherCurricula, useTeacherExams } from '@/hooks/queries';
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
import { SelectField, TextAreaField, TextField } from '@/components/ui/FormField';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { examKindLabel, examSessionLabel, formatBytes, isHeavyDocument, levelAndStream } from '@/utils/format';
import type { CurriculumRef, Exam, ExamExerciseInput, ExamKind, ExamRequest, ExamSession } from '@/types';
import { Button } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthContext';

const THIS_YEAR = new Date().getFullYear();

/**
 * Past national (2ème Bac) and regional (1ère Bac) exams of the curricula the teacher works in: paper and solution
 * as PDF, optional video solution. Like lesson content, they are published after an administrator's review.
 */
export function TeacherExamsPage() {
  const exams = useTeacherExams();
  const curricula = useTeacherCurricula();
  // a link "Ajouter un contrôle" from a semester opens the form for that programme and semester
  const [params, setParams] = useSearchParams();
  const preset = params.get('new') === 'control'
    ? { curriculumId: Number(params.get('curriculum')), semesterNumber: Number(params.get('semester')) || 1 }
    : null;
  const [editing, setEditing] = useState<Exam | 'new' | null>(preset ? 'new' : null);
  const closeEditor = () => { setEditing(null); if (preset) setParams({}, { replace: true }); };
  const [toDelete, setToDelete] = useState<Exam | null>(null);
  const [exercisesOf, setExercisesOf] = useState<Exam | null>(null);
  const toast = useToast();
  const { t } = useTranslation(['teacher', 'common']);
  // administrators publish their own exams and contrôles directly
  const isAdmin = useAuth().hasRole('ADMIN');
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
      toast.success(x.status === 'PUBLISHED' ? t('exams.published') : x.status === 'PENDING' ? t('exams.submitted') : t('exams.backToDraft'));
      refresh();
    },
    onError,
  });
  const upload = useMutation({
    mutationFn: ({ exam, part, file }: { exam: Exam; part: 'subject' | 'solution'; file: File }) => teacherApi.uploadExamFile(exam.id, part, file),
    onMutate: ({ file }) => { if (isHeavyDocument(file)) toast.info(t('common:messages.heavyFile', { size: formatBytes(file.size) })); },
    onSuccess: () => { toast.success(t('exams.fileSaved')); refresh(); },
    onError,
  });
  const remove = useMutation({
    mutationFn: (exam: Exam) => teacherApi.deleteExam(exam.id),
    onSuccess: () => { toast.success(t('exams.deleted')); refresh(); },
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
        title={t('exams.title')}
        description={t('exams.subtitle')}
        actions={<Button disabled={!canCreate} onClick={() => setEditing('new')}><Plus className="size-4" /> {t('exams.new')}</Button>}
      />
      {!canCreate && <p className="mb-6 text-sm text-slate-500">{t('exams.cannotCreate')}</p>}
      {list.length === 0 ? (
        <EmptyState icon={FileText} title={t('exams.empty')} description={t('exams.emptyHint')} />
      ) : (
        <ul className="space-y-4">
          {list.map((exam) => (
            <li key={exam.id} className={cn(cardClasses, 'p-5')}>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={exam.kind === 'NATIONAL' ? 'blue' : 'violet'}>
                  {exam.kind === 'CONTROL' ? t('common:exams.controlBadge', { number: exam.controlNumber }) : examKindLabel(exam.kind)}
                </Badge>
                {exam.kind === 'CONTROL'
                  ? <Badge variant="green">{t('common:outline.semester', { number: exam.semesterNumber })}</Badge>
                  : <Badge variant={exam.session === 'NORMAL' ? 'green' : 'amber'}>{examSessionLabel(exam.session)}</Badge>}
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
                <FileSlot label={t('exams.subjectPdf')} filename={exam.subjectFilename} size={exam.subjectSizeBytes} locked={exam.status === 'PENDING'}
                  onFile={(file) => upload.mutate({ exam, part: 'subject', file })} open={<ExamFileButton examId={exam.id} part="subject" label={t('common:buttons.open')} disabled={!exam.subjectFilename} />} />
                <FileSlot label={t('exams.solutionPdf')} filename={exam.solutionFilename} size={exam.solutionSizeBytes} locked={exam.status === 'PENDING'}
                  onFile={(file) => upload.mutate({ exam, part: 'solution', file })} open={<ExamFileButton examId={exam.id} part="solution" label={t('common:buttons.open')} disabled={!exam.solutionFilename} />} />
              </div>
              {exam.solutionVideoUrl && <p className="mt-3 truncate text-sm text-slate-600">{t('exams.videoSolution')}<a className="link" href={exam.solutionVideoUrl} target="_blank" rel="noopener noreferrer">{exam.solutionVideoUrl}</a></p>}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                {exam.status !== 'PENDING' && (
                  <Button variant="ghost" className="px-2 py-1 text-sm" onClick={() => setEditing(exam)}><Pencil className="size-4" /> {t('common:buttons.edit')}</Button>
                )}
                {exam.status !== 'PENDING' && (
                  <Button variant="ghost" className="px-2 py-1 text-sm" onClick={() => setExercisesOf(exam)}>
                    <ListOrdered className="size-4" /> {t('exams.exercises', { count: exam.exercises.length })}
                  </Button>
                )}
                {(exam.status === 'DRAFT' || exam.status === 'REJECTED') && (
                  <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={!exam.subjectFilename || action.isPending}
                    onClick={() => action.mutate({ exam, kind: 'submit' })}><Send className="size-4" /> {isAdmin ? t('workspace.publish') : t('common:buttons.submit')}</Button>
                )}
                {exam.status === 'PENDING' && (
                  <Button variant="ghost" className="px-2 py-1 text-sm" onClick={() => action.mutate({ exam, kind: 'withdraw' })}><Undo2 className="size-4" /> {t('workspace.withdraw')}</Button>
                )}
                {exam.status !== 'PENDING' && (
                  <Button variant="ghost" className="px-2 py-1 text-sm text-red-600 hover:bg-red-50" onClick={() => setToDelete(exam)}><Trash2 className="size-4" /> {t('common:buttons.delete')}</Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <ExamModal exam={editing === 'new' ? null : editing} curricula={curricula.data ?? []} onClose={closeEditor}
          preset={editing === 'new' ? preset : null}
          onSaved={() => { closeEditor(); refresh(); }} />
      )}
      {exercisesOf && (
        <ExercisesModal exam={exercisesOf} onClose={() => setExercisesOf(null)}
          onSaved={() => { setExercisesOf(null); toast.success(t('exams.exercisesSaved')); refresh(); }} />
      )}
      <ConfirmDialog
        open={toDelete != null}
        title={t('exams.deleteTitle')}
        message={t('exams.deleteMessage', { title: toDelete?.title ?? '' })}
        confirmLabel={t('common:buttons.delete')}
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
  const { t } = useTranslation(['teacher', 'common']);
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
      <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-1 truncate text-sm">{filename ? <>{filename} <span className="text-slate-400">{formatBytes(size)}</span></> : <span className="text-slate-400">{t('exams.noFile')}</span>}</p>
      <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) onFile(f);
        e.target.value = '';
      }} />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={locked} onClick={() => input.current?.click()}>
          <FileUp className="size-4" /> {filename ? t('exams.replace') : t('common:buttons.add')}
        </Button>
        {filename && open}
      </div>
    </div>
  );
}

function ExamModal({ exam, curricula, preset, onClose, onSaved }: {
  /** New contrôle of a given programme and semester. */
  preset?: { curriculumId: number; semesterNumber: number } | null;
  exam: Exam | null;
  curricula: CurriculumRef[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [curriculumId, setCurriculumId] = useState<number>(exam?.curriculumId ?? preset?.curriculumId ?? curricula[0]?.id ?? 0);
  const { t } = useTranslation(['teacher', 'common']);
  const [form, setForm] = useState<ExamRequest>({
    kind: exam?.kind ?? (preset ? 'CONTROL' : 'NATIONAL'),
    semesterNumber: exam?.semesterNumber ?? preset?.semesterNumber ?? 1,
    controlNumber: exam?.controlNumber ?? 1,
    year: exam?.year ?? THIS_YEAR - 1,
    session: exam?.session ?? 'NORMAL',
    title: exam?.customTitle ?? '',
    solutionVideoUrl: exam?.solutionVideoUrl ?? '',
    durationMinutes: exam?.durationMinutes ?? null,
    chapterIds: exam?.chapterIds ?? [],
  });
  const chapters = useTeacherChapters(curriculumId);
  const toggleChapter = (id: number) => setForm({ ...form,
    chapterIds: form.chapterIds?.includes(id) ? form.chapterIds.filter((x) => x !== id) : [...(form.chapterIds ?? []), id] });
  const save = useMutation({
    mutationFn: () => (exam ? teacherApi.updateExam(exam.id, form) : teacherApi.createExam(curriculumId, form)),
    onSuccess: onSaved,
  });
  return (
    <Modal open onClose={onClose} title={exam ? t('exams.edit') : form.kind === 'CONTROL' ? t('exams.newControl') : t('exams.new')}
      description={t('exams.filesLater')}
      footer={<>
        <Button variant="outline" onClick={onClose}>{t('common:buttons.cancel')}</Button>
        <Button disabled={save.isPending || !curriculumId} onClick={() => save.mutate()}>
          {save.isPending ? t('common:buttons.saving') : t('common:buttons.save')}
        </Button>
      </>}>
      <div className="space-y-4">
        {!exam && (
          <SelectField label={t('common:labels.programme')} value={curriculumId} onChange={(e) => { setCurriculumId(Number(e.target.value)); setForm({ ...form, chapterIds: [] }); }}>
            {curricula.map((c) => <option key={c.id} value={c.id}>{c.title} — {levelAndStream(c.level, c.stream)}</option>)}
          </SelectField>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField label={t('common:labels.type')} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as ExamKind })}>
            <option value="CONTROL">{t('exams.control')}</option>
            <option value="NATIONAL">{t('exams.national')}</option><option value="REGIONAL">{t('exams.regional')}</option>
          </SelectField>
          <TextField label={t('common:labels.year')} type="number" min={1990} max={2100} value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} />
          {form.kind === 'CONTROL' ? (
            <div className="grid grid-cols-2 gap-2">
              <SelectField label={t('exams.semester')} value={form.semesterNumber ?? 1} onChange={(e) => setForm({ ...form, semesterNumber: Number(e.target.value) })}>
                <option value={1}>S1</option><option value={2}>S2</option>
              </SelectField>
              <SelectField label={t('exams.controlNumber')} value={form.controlNumber ?? 1} onChange={(e) => setForm({ ...form, controlNumber: Number(e.target.value) })}>
                <option value={1}>1</option><option value={2}>2</option>
              </SelectField>
            </div>
          ) : (
            <SelectField label={t('common:labels.session')} value={form.session} onChange={(e) => setForm({ ...form, session: e.target.value as ExamSession })}>
              <option value="NORMAL">{t('exams.normal')}</option><option value="MAKEUP">{t('exams.makeup')}</option>
            </SelectField>
          )}
        </div>
        <TextField label={t('exams.titleOptional')} placeholder={form.kind === 'CONTROL' ? t('exams.controlTitlePlaceholder') : t('exams.titlePlaceholder')}
          value={form.title ?? ''} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <TextField label={t('exams.videoLink')} dir="ltr" placeholder="https://www.youtube.com/watch?v=…"
          value={form.solutionVideoUrl ?? ''} onChange={(e) => setForm({ ...form, solutionVideoUrl: e.target.value })} />
        <TextField label={t('exams.duration')} type="number" min={10} max={600} step={5} hint={t('exams.durationHint')}
          value={form.durationMinutes ?? ''} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value === '' ? null : Number(e.target.value) })} />
        <fieldset>
          <legend className="text-sm font-medium text-slate-700">{t('exams.chapters')}</legend>
          <p className="mb-2 text-xs text-slate-500">{t('exams.chaptersHint')}</p>
          {(chapters.data ?? []).length === 0 ? <p className="text-sm text-slate-500">{t('exams.noChapters')}</p> : (
            <div className="max-h-56 space-y-3 overflow-y-auto rounded-xl border border-slate-200 p-3">
              {[...new Set((chapters.data ?? []).map((c) => c.semesterNumber))].map((semester) => (
                <div key={semester}>
                  <p className="text-xs font-bold tracking-wide text-brand-700 uppercase">{t('common:outline.semester', { number: semester })}</p>
                  <ul className="mt-1 grid gap-1 sm:grid-cols-2">
                    {(chapters.data ?? []).filter((c) => c.semesterNumber === semester).map((c) => (
                      <li key={c.id}>
                        <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm hover:bg-slate-50">
                          <input type="checkbox" className="size-4 accent-brand-600" checked={form.chapterIds?.includes(c.id) ?? false} onChange={() => toggleChapter(c.id)} />
                          <span dir="auto">{c.title}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </fieldset>
        <InlineError message={save.error ? errorMessage(save.error) : null} />
      </div>
    </Modal>
  );
}

const emptyExercise = (n: number, label: string): ExamExerciseInput => ({ title: `${label} ${n}`, chapterId: null, points: null, statement: '', solution: '' });

/** The exercises of a paper, each tagged with its chapter, so students can revise chapter by chapter. */
function ExercisesModal({ exam, onClose, onSaved }: { exam: Exam; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation(['teacher', 'common']);
  const chapters = useTeacherChapters(exam.curriculumId);
  const [items, setItems] = useState<ExamExerciseInput[]>(() => exam.exercises.map((x) => ({
    title: x.title, chapterId: x.chapterId, points: x.points == null ? null : Number(x.points), statement: x.statement ?? '', solution: x.solution ?? '',
  })));
  const update = (i: number, change: Partial<ExamExerciseInput>) => setItems(items.map((x, j) => (j === i ? { ...x, ...change } : x)));
  const save = useMutation({ mutationFn: () => teacherApi.saveExamExercises(exam.id, items), onSuccess: onSaved });
  return (
    <Modal open onClose={onClose} size="lg" title={t('exams.exercisesTitle')}
      description={exam.status === 'PUBLISHED' ? t('exams.exercisesIntroPublished') : t('exams.exercisesIntro')}
      footer={<>
        <Button variant="outline" onClick={onClose}>{t('common:buttons.cancel')}</Button>
        <Button disabled={save.isPending || items.some((x) => !x.title.trim())} onClick={() => save.mutate()}>
          {save.isPending ? t('common:buttons.saving') : t('common:buttons.save')}
        </Button>
      </>}>
      <div className="space-y-4">
        {items.map((x, i) => (
          <fieldset key={i} className="space-y-3 rounded-2xl border border-slate-200 p-4">
            <legend className="sr-only">{t('exams.exerciseNumber', { number: i + 1 })}</legend>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_6rem_auto]">
              <TextField label={t('common:labels.title')} value={x.title} maxLength={200} onChange={(e) => update(i, { title: e.target.value })} />
              <TextField label={t('common:labels.points')} type="number" min={0} max={100} step={0.25} value={x.points ?? ''}
                onChange={(e) => update(i, { points: e.target.value === '' ? null : Number(e.target.value) })} />
              <Button variant="ghost" className="self-end p-2 text-red-600 hover:bg-red-50" aria-label={t('exams.removeExercise', { number: i + 1 })}
                onClick={() => setItems(items.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
            </div>
            <SelectField label={t('common:labels.chapter')} value={x.chapterId ?? ''}
              onChange={(e) => update(i, { chapterId: e.target.value === '' ? null : Number(e.target.value) })}>
              <option value="">{t('exams.noChapter')}</option>
              {(chapters.data ?? []).map((c) => <option key={c.id} value={c.id}>S{c.semesterNumber} — {c.title}</option>)}
            </SelectField>
            <TextAreaField label={t('exams.statement')} rows={3} dir="auto" className="font-mono" placeholder={t('exams.statementPlaceholder')}
              value={x.statement ?? ''} onChange={(e) => update(i, { statement: e.target.value })} />
            <TextAreaField label={t('exams.solutionText')} rows={3} dir="auto" className="font-mono"
              value={x.solution ?? ''} onChange={(e) => update(i, { solution: e.target.value })} />
          </fieldset>
        ))}
        {items.length < 30 && (
          <Button variant="outline" onClick={() => setItems([...items, emptyExercise(items.length + 1, t('exams.exerciseDefault'))])}>
            <Plus className="size-4" /> {t('exams.addExercise')}
          </Button>
        )}
        <InlineError message={save.error ? errorMessage(save.error) : null} />
      </div>
    </Modal>
  );
}
