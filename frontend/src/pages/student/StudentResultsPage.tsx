import { Link } from 'react-router-dom';
import { ClipboardCheck } from 'lucide-react';
import { useMyResults } from '@/hooks/queries';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { Badge } from '@/components/ui/badge';
import { AttemptStatusBadge } from '@/components/StatusBadges';
import { formatDate } from '@/utils/format';
import type { AttemptSummary } from '@/types';
import { Card } from '@/components/ui/card';
import { useTranslation } from 'react-i18next';

export function StudentResultsPage() {
  const { t } = useTranslation(['student', 'common']);
  const { data, isLoading, error, refetch } = useMyResults();
  return (
    <div>
      <PageHeader title={t('results.title')} description={t('results.subtitle')} />
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.length === 0 && <EmptyState icon={ClipboardCheck} title={t('results.empty')} description={t('results.emptyHint')} />}
      {data && data.length > 0 && <ResultsTable results={data} />}
    </div>
  );
}

export function ResultsTable({ results }: { results: AttemptSummary[] }) {
  const { t } = useTranslation(['student', 'common']);
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-start text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
          <tr><th className="px-4 py-3">{t('results.activity')}</th><th className="px-4 py-3">{t('results.lesson')}</th><th className="px-4 py-3">{t('results.status')}</th><th className="px-4 py-3">{t('results.score')}</th><th className="px-4 py-3">{t('results.date')}</th></tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {results.map((r) => (
            <tr key={`${r.kind}-${r.id}`}>
              <td className="px-4 py-3">
                <Link to={`/student/${r.kind === 'QUIZ' ? 'quiz' : 'exercise'}-attempts/${r.id}`} className="font-medium text-slate-800 hover:text-brand-700">
                  <bdi>{r.itemTitle}</bdi>
                </Link>
                <div className="mt-0.5"><Badge variant={r.kind === 'QUIZ' ? 'violet' : 'blue'}>{r.kind === 'QUIZ' ? t('results.quizAttempt', { number: r.attemptNumber }) : t('results.exercise')}</Badge></div>
              </td>
              <td className="px-4 py-3 text-slate-600"><bdi>{r.chapterTitle}</bdi></td>
              <td className="px-4 py-3"><AttemptStatusBadge status={r.status} kind={r.kind} /></td>
              <td className="px-4 py-3 font-semibold">
                {r.scorePct != null ? `${r.scorePct} %` : '—'}
                {r.passed != null && <span className={`ms-2 text-xs ${r.passed ? 'text-emerald-600' : 'text-red-600'}`}>{r.passed ? t('results.passed') : t('results.failed')}</span>}
              </td>
              <td className="px-4 py-3 text-slate-500">{formatDate(r.submittedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
