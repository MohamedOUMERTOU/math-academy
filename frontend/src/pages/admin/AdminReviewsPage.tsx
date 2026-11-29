import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileSearch, XCircle } from 'lucide-react';
import { useReviewQueue } from '@/hooks/queries';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import { Markdown } from '@/components/Markdown';
import { PdfEye } from '@/components/PdfPreview';
import { learningApi } from '@/services/learningApi';
import { ResourceIcon } from '@/components/ResourceIcon';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner, Spinner } from '@/components/ui/Spinner';
import { ErrorState, InlineError } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { examKindLabel, examSessionLabel, formatBytes, formatDate, questionTypeLabel } from '@/utils/format';
import type { ChapterSeries, ChapterTip, Exam, Exercise, LessonContent, Quiz, ReviewQueueItem } from '@/types';
import { ExamFileButton } from '@/components/ExamFileButton';
import { ExamExerciseCard } from '@/components/ExamExerciseCard';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { labelClasses } from '@/components/ui/label';
import { countLabel } from '@/utils/format';
import { useTranslation } from 'react-i18next';


export function AdminReviewsPage() {
  const { t } = useTranslation(['admin', 'common']);
  const { data, isLoading, error, refetch } = useReviewQueue();
  const [open, setOpen] = useState<ReviewQueueItem | null>(null);
  return (
    <div>
      <PageHeader title={t('reviews.title')} description={t('reviews.subtitle')} />
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.length === 0 && <EmptyState icon={FileSearch} title={t('reviews.empty')} description={t('reviews.emptyHint')} />}
      {data && data.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-start text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
              <tr><th className="px-4 py-3">{t('reviews.item')}</th><th className="px-4 py-3">{t('reviews.lessonCurriculum')}</th><th className="px-4 py-3">{t('reviews.teacher')}</th><th className="px-4 py-3">{t('reviews.submittedOn')}</th><th className="px-4 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((r) => (
                <tr key={`${r.kind}-${r.id}`}>
                  <td className="px-4 py-3">
                    <Badge variant={r.kind === 'CONTENT' ? 'blue' : r.kind === 'EXERCISE' || r.kind === 'SERIES' ? 'green' : r.kind === 'QUIZ' ? 'violet' : 'amber'}>{t(`reviews.kinds.${r.kind}`)}</Badge>
                    <p className="mt-1 font-medium">{r.title}{r.version != null && <span className="text-slate-500"> · v{r.version}</span>}</p>
                  </td>
                  <td className="px-4 py-3"><p>{whereLabel(r, t)}</p><p className="text-xs text-slate-500">{r.lesson.curriculumTitle}{r.lesson.semesterNumber ? ` · S${r.lesson.semesterNumber}` : ''}</p></td>
                  <td className="px-4 py-3">{r.authorName}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(r.submittedAt)}</td>
                  <td className="px-4 py-3 text-end"><Button variant="outline" className="px-3 py-1.5" onClick={() => setOpen(r)}>{t('reviews.review')}</Button></td>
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
  const { t } = useTranslation(['admin', 'common']);
  const queryClient = useQueryClient();
  const detail = useQuery({
    queryKey: ['admin', 'review-detail', item.kind, item.id],
    queryFn: (): Promise<LessonContent | Exercise | Quiz | Exam | ChapterSeries | ChapterTip> => {
      switch (item.kind) {
        case 'CONTENT': return adminApi.content(item.id);
        case 'EXERCISE': return adminApi.exercise(item.id);
        case 'QUIZ': return adminApi.quiz(item.id);
        case 'SERIES': return adminApi.series(item.id);
        case 'TIP': return adminApi.tip(item.id);
        default: return adminApi.exam(item.id);
      }
    },
  });
  const decide = useMutation({
    mutationFn: (approve: boolean) => (approve ? adminApi.approve(item.kind, item.id) : adminApi.reject(item.kind, item.id, comment)),
    onSuccess: (_, approve) => {
      toast.success(approve ? t('reviews.approved') : t('reviews.sentBack'));
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Modal open onClose={onClose} size="lg" title={`${t(`reviews.kinds.${item.kind}`)} : ${item.title}`}
      description={`${item.lesson.curriculumTitle} · ${whereLabel(item, t)}${t('reviews.by', { name: item.authorName })}`}
      footer={<>
        <Button variant="outline" disabled={!comment.trim() || decide.isPending} onClick={() => decide.mutate(false)}>
          <XCircle className="size-4 text-red-600" /> {t('reviews.requestChanges')}
        </Button>
        <Button disabled={decide.isPending} onClick={() => decide.mutate(true)}>
          <CheckCircle2 className="size-4" /> {t('reviews.approve')}
        </Button>
      </>}>
      {detail.isLoading && <Spinner label={t('common:messages.loading')} />}
      {detail.error && <InlineError message={errorMessage(detail.error)} />}
      {detail.data && item.kind === 'CONTENT' && <ContentPreview content={detail.data as LessonContent} />}
      {detail.data && (item.kind === 'EXERCISE' || item.kind === 'QUIZ') && <QuestionsPreview item={detail.data as Exercise | Quiz} />}
      {detail.data && item.kind === 'EXAM' && <ExamPreview exam={detail.data as Exam} />}
      {detail.data && item.kind === 'SERIES' && <SeriesPreview series={detail.data as ChapterSeries} />}
      {detail.data && item.kind === 'TIP' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-950"><Markdown>{(detail.data as ChapterTip).body}</Markdown></div>
      )}
      <label className="mt-6 block">
        <span className={labelClasses}>{t('reviews.comment')}</span>
        <Textarea rows={2} dir="auto" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} />
      </label>
    </Modal>
  );
}

function ContentPreview({ content }: { content: LessonContent }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <Markdown>{content.bodyMarkdown}</Markdown>
      {(content.summary || content.mindMap) && (
        <ul className="space-y-1 border-t border-slate-100 pt-3 text-sm">
          {[content.summary, content.mindMap].filter((r) => r != null).map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-2"><ResourceIcon type={r.type} className="size-4" />
              <span className="font-medium">{r.role === 'SUMMARY' ? t('lessonFiles.summary') : t('lessonFiles.mindMap')}</span>
              <span className="text-xs text-slate-400">{r.originalFilename}</span>
              <PdfEye cacheKey={['resource', r.id]} fetchUrl={() => learningApi.accessUrl(r.id)} title={r.title} className="ms-auto" /></li>
          ))}
        </ul>
      )}
      {content.resources.length > 0 && (
        <ul className="space-y-1 border-t border-slate-100 pt-3 text-sm">
          {content.resources.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-2"><ResourceIcon type={r.type} className="size-4" /> {r.title}
              <span className="text-xs text-slate-400">{r.originalFilename ?? r.externalUrl}</span>
              {r.type === 'PDF' && <PdfEye cacheKey={['resource', r.id]} fetchUrl={() => learningApi.accessUrl(r.id)} title={r.title} className="ms-auto" />}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function QuestionsPreview({ item }: { item: Exercise | Quiz }) {
  const { t } = useTranslation(['admin', 'common']);
  return (
    <ol className="space-y-4">
      {item.questions.map((q, i) => (
        <li key={q.id} className="rounded-xl border border-slate-200 p-4">
          <p className="mb-1 text-xs font-semibold text-slate-400 uppercase">{i + 1}. {questionTypeLabel(q.type)} · {countLabel('points', Number(q.points))}</p>
          <Markdown compact>{q.prompt}</Markdown>
          {q.options.length > 0 && (
            <ul className="mt-2 space-y-1 text-sm">
              {q.options.map((o) => <li key={o.id} className={o.correct ? 'font-semibold text-emerald-700' : 'text-slate-600'}>{o.correct ? '✓ ' : '· '}{o.label}</li>)}
            </ul>
          )}
          {q.expectedNumeric != null && <p className="mt-2 text-sm">{t('reviews.expected')}<code dir="ltr">{Number(q.expectedNumeric)}</code>{q.tolerance ? ` ± ${Number(q.tolerance)}` : ''}</p>}
          {q.expectedExpression && <p className="mt-2 text-sm">{t('reviews.expected')}<code dir="ltr">{q.expectedExpression}</code></p>}
          {q.expectedText && <p className="mt-2 text-sm">{t('reviews.modelAnswer')}{q.expectedText}</p>}
        </li>
      ))}
    </ol>
  );
}

/** Where an item sits: the lesson, the chapter (quizzes, series, tips) or the semester (contrôles). */
function whereLabel(item: ReviewQueueItem, t: (key: 'reviews.exams') => string): string {
  if (item.kind === 'EXAM') return t('reviews.exams');
  if (item.kind === 'CONTENT') return `${item.lesson.chapterTitle} · ${item.lesson.lessonTitle}`;
  return item.lesson.chapterTitle ?? '';
}

function SeriesPreview({ series }: { series: ChapterSeries }) {
  const { t } = useTranslation(['admin', 'common']);
  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      <div><dt className="text-slate-500">{t('common:series.statement')}</dt>
        <dd className="flex items-center gap-2 font-medium">{series.statementFilename ?? '—'}
          {series.statementFilename && <PdfEye cacheKey={['series', series.id, 'statement']} fetchUrl={() => learningApi.seriesUrl(series.id, 'statement')} title={t('common:series.statement')} />}</dd></div>
      <div><dt className="text-slate-500">{t('common:series.solution')}</dt>
        <dd className="flex items-center gap-2 font-medium">{series.solutionFilename ?? t('common:series.noSolution')}
          {series.solutionFilename && <PdfEye cacheKey={['series', series.id, 'solution']} fetchUrl={() => learningApi.seriesUrl(series.id, 'solution')} title={t('common:series.solution')} />}</dd></div>
      {series.solutionVideoUrl && (
        <div className="sm:col-span-2"><dt className="text-slate-500">{t('reviews.video')}</dt>
          <dd><a className="link break-all" href={series.solutionVideoUrl} target="_blank" rel="noopener noreferrer">{series.solutionVideoUrl}</a></dd></div>
      )}
    </dl>
  );
}

function ExamPreview({ exam }: { exam: Exam }) {
  const { t } = useTranslation(['admin', 'common']);
  return (
    <>
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      <div><dt className="text-slate-500">{t('reviews.type')}</dt><dd className="font-medium">{examKindLabel(exam.kind)}</dd></div>
      <div><dt className="text-slate-500">{t('reviews.session')}</dt><dd className="font-medium">{exam.year} · {examSessionLabel(exam.session)}</dd></div>
      <div><dt className="text-slate-500">{t('reviews.subject')}</dt><dd className="font-medium">{exam.subjectFilename ?? '—'} <span className="text-slate-400">{formatBytes(exam.subjectSizeBytes)}</span></dd></div>
      <div><dt className="text-slate-500">{t('reviews.solution')}</dt><dd className="font-medium">{exam.solutionFilename ?? '—'} <span className="text-slate-400">{formatBytes(exam.solutionSizeBytes)}</span></dd></div>
      {exam.solutionVideoUrl && (
        <div className="sm:col-span-2"><dt className="text-slate-500">{t('reviews.video')}</dt>
          <dd><a className="link break-all" href={exam.solutionVideoUrl} target="_blank" rel="noopener noreferrer">{exam.solutionVideoUrl}</a></dd></div>
      )}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <ExamFileButton examId={exam.id} part="subject" label={t('reviews.openSubject')} disabled={!exam.subjectFilename} />
        <ExamFileButton examId={exam.id} part="solution" label={t('reviews.openSolution')} disabled={!exam.solutionFilename} />
      </div>
    </dl>
    {/* the exercises students will practise, with their chapter and solution */}
    {exam.exercises.length > 0 && (
      <ul className="mt-4 space-y-3">{exam.exercises.map((x) => <ExamExerciseCard key={x.id} exercise={x} />)}</ul>
    )}
    </>
  );
}
