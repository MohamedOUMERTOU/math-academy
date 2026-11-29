import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ClipboardCheck } from 'lucide-react';
import { useCorrections } from '@/hooks/queries';
import { teacherApi } from '@/services/teacherApi';
import { errorMessage } from '@/services/api';
import { AttemptResultView } from '@/components/AttemptResultView';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/utils/format';
import type { AnswerResult } from '@/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { labelClasses } from '@/components/ui/label';
import { useTranslation } from 'react-i18next';

export function CorrectionsPage() {
  const { t } = useTranslation(['teacher', 'common']);
  const [page, setPage] = useState(0);
  const { data, isLoading, error, refetch } = useCorrections(page);
  return (
    <div>
      <PageHeader title={t('corrections.title')} description={t('corrections.subtitle')} />
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.content.length === 0 && <EmptyState icon={ClipboardCheck} title={t('corrections.empty')} description={t('corrections.emptyHint')} />}
      {data && data.content.length > 0 && (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-start text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                <tr><th className="px-4 py-3">{t('corrections.student')}</th><th className="px-4 py-3">{t('corrections.exercise')}</th><th className="px-4 py-3">{t('corrections.toGrade')}</th><th className="px-4 py-3">{t('corrections.submittedOn')}</th><th className="px-4 py-3" /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.content.map((c) => (
                  <tr key={c.attemptId}>
                    <td className="px-4 py-3 font-medium">{c.studentName}</td>
                    <td className="px-4 py-3"><p>{c.exerciseTitle}</p><p className="text-xs text-slate-500">{c.chapter.chapterTitle}</p></td>
                    <td className="px-4 py-3">{c.answersToCorrect}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(c.submittedAt)}</td>
                    <td className="px-4 py-3 text-end"><Link to={`/teacher/corrections/${c.attemptId}`} className={cn(buttonVariants({ variant: 'outline' }), 'px-3 py-1.5')}>{t('corrections.grade')}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
    </div>
  );
}

export function CorrectionDetailPage() {
  const { t } = useTranslation(['teacher', 'common']);
  const attemptId = Number(useParams().attemptId);
  const key = ['teacher', 'attempt', attemptId];
  const { data, isLoading, error, refetch } = useQuery({ queryKey: key, queryFn: () => teacherApi.exerciseAttempt(attemptId), retry: false });
  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/teacher/corrections" className={cn(buttonVariants({ variant: 'ghost' }), '-ms-3 mb-4 text-sm')}><ArrowLeft className="size-4 rtl:-scale-x-100" /> {t('corrections.title')}</Link>
      <PageHeader title={data.itemTitle} description={t('corrections.answersOf', { name: data.studentName })} />
      <AttemptResultView result={data} renderExtra={(a) => (a.type === 'TEXT' || a.awaitingCorrection) && <CorrectionForm attemptId={attemptId} answer={a} />} />
    </div>
  );
}

function CorrectionForm({ attemptId, answer }: { attemptId: number; answer: AnswerResult }) {
  const { t } = useTranslation(['teacher', 'common']);
  const [points, setPoints] = useState(answer.points == null ? '' : String(Number(answer.points)));
  const [comment, setComment] = useState(answer.correctorComment ?? '');
  const toast = useToast();
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: () => teacherApi.correct(attemptId, answer.questionId, Number(points), comment || undefined),
    onSuccess: (r) => {
      queryClient.setQueryData(['teacher', 'attempt', attemptId], r);
      void queryClient.invalidateQueries({ queryKey: ['teacher', 'corrections'] });
      void queryClient.invalidateQueries({ queryKey: ['teacher', 'dashboard'] });
      toast.success(r.status === 'GRADED' ? t('corrections.fullyGraded') : t('corrections.saved'));
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <form className="mt-4 grid gap-3 rounded-xl border border-brand-200 bg-brand-50/40 p-4 sm:grid-cols-[8rem_1fr_auto] sm:items-end"
      onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <label className="block"><span className={labelClasses}>{t('corrections.pointsOf', { max: Number(answer.maxPoints) })}</span>
        <Input type="number" min={0} max={Number(answer.maxPoints)} step={0.25} required value={points} onChange={(e) => setPoints(e.target.value)} />
      </label>
      <label className="block"><span className={labelClasses}>{t('corrections.comment')}</span>
        <Input value={comment} dir="auto" onChange={(e) => setComment(e.target.value)} maxLength={2000} />
      </label>
      <Button type="submit" disabled={save.isPending || points === ''}>{t('common:buttons.save')}</Button>
    </form>
  );
}
