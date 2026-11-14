import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileSearch, XCircle } from 'lucide-react';
import { useReviewQueue } from '@/hooks/queries';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import { Markdown } from '@/components/Markdown';
import { ResourceIcon } from '@/components/ResourceIcon';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner, Spinner } from '@/components/ui/Spinner';
import { ErrorState, InlineError } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { EXAM_KIND_LABELS, EXAM_SESSION_LABELS, formatBytes, formatDate, QUESTION_TYPE_LABELS } from '@/utils/format';
import type { Exam, Exercise, LessonContent, Quiz, ReviewQueueItem } from '@/types';
import { ExamFileButton } from '@/components/ExamFileButton';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { labelClasses } from '@/components/ui/label';

const KIND_LABEL = { CONTENT: 'Contenu de leçon', EXERCISE: 'Exercice', QUIZ: 'Quiz', EXAM: 'Examen' } as const;

export function AdminReviewsPage() {
  const { data, isLoading, error, refetch } = useReviewQueue();
  const [open, setOpen] = useState<ReviewQueueItem | null>(null);
  return (
    <div>
      <PageHeader title="Validations" description="Les soumissions des enseignants en attente. Les élèves ne voient que le contenu validé." />
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.length === 0 && <EmptyState icon={FileSearch} title="Rien à valider" description="Les nouvelles soumissions apparaîtront ici." />}
      {data && data.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
              <tr><th className="px-4 py-3">Élément</th><th className="px-4 py-3">Leçon / programme</th><th className="px-4 py-3">Enseignant</th><th className="px-4 py-3">Soumis le</th><th className="px-4 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((r) => (
                <tr key={`${r.kind}-${r.id}`}>
                  <td className="px-4 py-3">
                    <Badge variant={r.kind === 'CONTENT' ? 'blue' : r.kind === 'EXERCISE' ? 'green' : r.kind === 'QUIZ' ? 'violet' : 'amber'}>{KIND_LABEL[r.kind]}</Badge>
                    <p className="mt-1 font-medium">{r.title}{r.version != null && <span className="text-slate-500"> · v{r.version}</span>}</p>
                  </td>
                  <td className="px-4 py-3"><p>{r.kind === 'EXAM' ? 'Examens' : r.lesson.lessonTitle}</p><p className="text-xs text-slate-500">{r.lesson.curriculumTitle}{r.lesson.chapterTitle ? ` · ${r.lesson.chapterTitle}` : ''}</p></td>
                  <td className="px-4 py-3">{r.authorName}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(r.submittedAt)}</td>
                  <td className="px-4 py-3 text-right"><Button variant="outline" className="px-3 py-1.5" onClick={() => setOpen(r)}>Examiner</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {open && <ReviewModal item={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function ReviewModal({ item, onClose }: { item: ReviewQueueItem; onClose: () => void }) {
  const [comment, setComment] = useState('');
  const toast = useToast();
  const queryClient = useQueryClient();
  const detail = useQuery({
    queryKey: ['admin', 'review-detail', item.kind, item.id],
    queryFn: (): Promise<LessonContent | Exercise | Quiz | Exam> => {
      switch (item.kind) {
        case 'CONTENT': return adminApi.content(item.id);
        case 'EXERCISE': return adminApi.exercise(item.id);
        case 'QUIZ': return adminApi.quiz(item.id);
        default: return adminApi.exam(item.id);
      }
    },
  });
  const decide = useMutation({
    mutationFn: (approve: boolean) => (approve ? adminApi.approve(item.kind, item.id) : adminApi.reject(item.kind, item.id, comment)),
    onSuccess: (_, approve) => {
      toast.success(approve ? 'Validé et publié' : 'Renvoyé à l’enseignant');
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Modal open onClose={onClose} size="lg" title={`${KIND_LABEL[item.kind]}: ${item.title}`}
      description={`${item.lesson.curriculumTitle}${item.kind === 'EXAM' ? '' : ` · ${item.lesson.lessonTitle}`} · par ${item.authorName}`}
      footer={<>
        <Button variant="outline" disabled={!comment.trim() || decide.isPending} onClick={() => decide.mutate(false)}>
          <XCircle className="size-4 text-red-600" /> Demander des modifications
        </Button>
        <Button disabled={decide.isPending} onClick={() => decide.mutate(true)}>
          <CheckCircle2 className="size-4" /> Valider et publier
        </Button>
      </>}>
      {detail.isLoading && <Spinner label="Chargement…" />}
      {detail.error && <InlineError message={errorMessage(detail.error)} />}
      {detail.data && item.kind === 'CONTENT' && <ContentPreview content={detail.data as LessonContent} />}
      {detail.data && (item.kind === 'EXERCISE' || item.kind === 'QUIZ') && <QuestionsPreview item={detail.data as Exercise | Quiz} />}
      {detail.data && item.kind === 'EXAM' && <ExamPreview exam={detail.data as Exam} />}
      <label className="mt-6 block">
        <span className={labelClasses}>Commentaire pour l’enseignant (obligatoire pour demander des modifications)</span>
        <Textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} />
      </label>
    </Modal>
  );
}

function ContentPreview({ content }: { content: LessonContent }) {
  return (
    <div className="space-y-4">
      <Markdown>{content.bodyMarkdown}</Markdown>
      {content.resources.length > 0 && (
        <ul className="space-y-1 border-t border-slate-100 pt-3 text-sm">
          {content.resources.map((r) => (
            <li key={r.id} className="flex items-center gap-2"><ResourceIcon type={r.type} className="size-4" /> {r.title}
              <span className="text-xs text-slate-400">{r.originalFilename ?? r.externalUrl}</span></li>
          ))}
        </ul>
      )}
    </div>
  );
}

function QuestionsPreview({ item }: { item: Exercise | Quiz }) {
  return (
    <ol className="space-y-4">
      {item.questions.map((q, i) => (
        <li key={q.id} className="rounded-xl border border-slate-200 p-4">
          <p className="mb-1 text-xs font-semibold text-slate-400 uppercase">{i + 1}. {QUESTION_TYPE_LABELS[q.type]} · {Number(q.points)} pt</p>
          <Markdown compact>{q.prompt}</Markdown>
          {q.options.length > 0 && (
            <ul className="mt-2 space-y-1 text-sm">
              {q.options.map((o) => <li key={o.id} className={o.correct ? 'font-semibold text-emerald-700' : 'text-slate-600'}>{o.correct ? '✓ ' : '· '}{o.label}</li>)}
            </ul>
          )}
          {q.expectedNumeric != null && <p className="mt-2 text-sm">Attendu : <code>{Number(q.expectedNumeric)}</code>{q.tolerance ? ` ± ${Number(q.tolerance)}` : ''}</p>}
          {q.expectedExpression && <p className="mt-2 text-sm">Attendu : <code>{q.expectedExpression}</code></p>}
          {q.expectedText && <p className="mt-2 text-sm">Réponse modèle : {q.expectedText}</p>}
        </li>
      ))}
    </ol>
  );
}

function ExamPreview({ exam }: { exam: Exam }) {
  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      <div><dt className="text-slate-500">Type</dt><dd className="font-medium">{EXAM_KIND_LABELS[exam.kind]}</dd></div>
      <div><dt className="text-slate-500">Session</dt><dd className="font-medium">{exam.year} · {EXAM_SESSION_LABELS[exam.session]}</dd></div>
      <div><dt className="text-slate-500">Sujet</dt><dd className="font-medium">{exam.subjectFilename ?? '—'} <span className="text-slate-400">{formatBytes(exam.subjectSizeBytes)}</span></dd></div>
      <div><dt className="text-slate-500">Corrigé</dt><dd className="font-medium">{exam.solutionFilename ?? '—'} <span className="text-slate-400">{formatBytes(exam.solutionSizeBytes)}</span></dd></div>
      {exam.solutionVideoUrl && (
        <div className="sm:col-span-2"><dt className="text-slate-500">Correction vidéo</dt>
          <dd><a className="link break-all" href={exam.solutionVideoUrl} target="_blank" rel="noopener noreferrer">{exam.solutionVideoUrl}</a></dd></div>
      )}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <ExamFileButton examId={exam.id} part="subject" label="Ouvrir le sujet" disabled={!exam.subjectFilename} />
        <ExamFileButton examId={exam.id} part="solution" label="Ouvrir le corrigé" disabled={!exam.solutionFilename} />
      </div>
    </dl>
  );
}
