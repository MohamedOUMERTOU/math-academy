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

export function StudentResultsPage() {
  const { data, isLoading, error, refetch } = useMyResults();
  return (
    <div>
      <PageHeader title="Mes résultats" description="Tous vos exercices et quiz envoyés, avec leur correction." />
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.length === 0 && <EmptyState icon={ClipboardCheck} title="Aucun résultat pour le moment" description="Ouvrez une leçon pour trouver ses exercices et quiz." />}
      {data && data.length > 0 && <ResultsTable results={data} />}
    </div>
  );
}

export function ResultsTable({ results }: { results: AttemptSummary[] }) {
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
          <tr><th className="px-4 py-3">Activité</th><th className="px-4 py-3">Leçon</th><th className="px-4 py-3">Statut</th><th className="px-4 py-3">Note</th><th className="px-4 py-3">Date</th></tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {results.map((r) => (
            <tr key={`${r.kind}-${r.id}`}>
              <td className="px-4 py-3">
                <Link to={`/student/${r.kind === 'QUIZ' ? 'quiz' : 'exercise'}-attempts/${r.id}`} className="font-medium text-slate-800 hover:text-brand-700">
                  {r.itemTitle}
                </Link>
                <div className="mt-0.5"><Badge variant={r.kind === 'QUIZ' ? 'violet' : 'blue'}>{r.kind === 'QUIZ' ? `Quiz · tentative ${r.attemptNumber}` : 'Exercice'}</Badge></div>
              </td>
              <td className="px-4 py-3 text-slate-600">{r.lessonTitle}</td>
              <td className="px-4 py-3"><AttemptStatusBadge status={r.status} /></td>
              <td className="px-4 py-3 font-semibold">
                {r.scorePct != null ? `${r.scorePct} %` : '—'}
                {r.passed != null && <span className={`ml-2 text-xs ${r.passed ? 'text-emerald-600' : 'text-red-600'}`}>{r.passed ? 'réussi' : 'non réussi'}</span>}
              </td>
              <td className="px-4 py-3 text-slate-500">{formatDate(r.submittedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
