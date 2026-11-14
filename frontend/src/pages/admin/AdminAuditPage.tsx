import { useState } from 'react';
import { ScrollText, Search } from 'lucide-react';
import { useAudit } from '@/hooks/queries';
import { useDebounce } from '@/hooks/useDebounce';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { Badge } from '@/components/ui/badge';
import { formatDateTime } from '@/utils/format';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';

const ENTITY_TYPES = ['Curriculum', 'Category', 'Chapter', 'Lesson', 'LessonContent', 'Exercise', 'Quiz', 'Exam', 'Enrollment', 'UserProfile', 'PlatformSetting'];

export function AdminAuditPage() {
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(0);
  const a = useDebounce(action);
  const { data, isLoading, error, refetch } = useAudit({ entityType: entityType || undefined, action: a || undefined, page });

  return (
    <div>
      <PageHeader title="Journal d’audit" description="Toutes les modifications du programme, des contenus, des inscriptions, des rôles et des paramètres. Les entrées ne peuvent pas être modifiées." />
      <Card className="mb-6 grid gap-3 p-4 sm:grid-cols-[1fr_14rem]">
        <label className="relative">
          <span className="sr-only">Action</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Action, ex. APPROVED" value={action} onChange={(e) => { setAction(e.target.value); setPage(0); }} />
        </label>
        <NativeSelect aria-label="Type d’élément" value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(0); }}>
          <option value="">Tous les éléments</option>
          {ENTITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </NativeSelect>
      </Card>
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.content.length === 0 && <EmptyState icon={ScrollText} title="Aucune entrée" />}
      {data && data.content.length > 0 && (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Auteur</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Élément</th><th className="px-4 py-3">Détails</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.content.map((e) => (
                  <tr key={e.id} className="align-top">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">{formatDateTime(e.occurredAt)}</td>
                    <td className="px-4 py-3">{e.actorName ?? <span className="text-slate-400">{e.actorKeycloakId}</span>}</td>
                    <td className="px-4 py-3"><Badge variant="blue">{e.action}</Badge></td>
                    <td className="px-4 py-3">{e.entityType}{e.entityId != null && <span className="text-slate-400"> #{e.entityId}</span>}</td>
                    <td className="px-4 py-3"><code className="text-xs break-all text-slate-600">{e.details ? JSON.stringify(e.details) : ''}</code></td>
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
