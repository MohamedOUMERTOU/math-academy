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
import { useTranslation } from 'react-i18next';

const ENTITY_TYPES: string[] = ['Curriculum', 'Category', 'Chapter', 'Lesson', 'LessonContent', 'Exercise', 'Quiz', 'Exam', 'Enrollment', 'UserProfile', 'PlatformSetting'];
type EntityType = 'Curriculum' | 'Category' | 'Chapter' | 'Lesson' | 'LessonContent' | 'Exercise' | 'Quiz' | 'Exam' | 'Enrollment' | 'UserProfile' | 'PlatformSetting';

export function AdminAuditPage() {
  const { t } = useTranslation(['admin', 'common']);
  const entityLabel = (type: string) => (ENTITY_TYPES.includes(type) ? t(`audit.entities.${type as EntityType}`) : type);
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(0);
  const a = useDebounce(action);
  const { data, isLoading, error, refetch } = useAudit({ entityType: entityType || undefined, action: a || undefined, page });

  return (
    <div>
      <PageHeader title={t('audit.title')} description={t('audit.subtitle')} />
      <Card className="mb-6 grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <label className="relative">
          <span className="sr-only">{t('audit.action')}</span>
          <Search className="pointer-events-none absolute top-1/2 start-3 size-4 -translate-y-1/2 text-slate-400" />
          <Input className="ps-9" dir="ltr" placeholder={t('audit.actionPlaceholder')} value={action} onChange={(e) => { setAction(e.target.value); setPage(0); }} />
        </label>
        <NativeSelect aria-label={t('audit.entityType')} value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(0); }}>
          <option value="">{t('audit.allEntities')}</option>
          {ENTITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </NativeSelect>
      </Card>
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.content.length === 0 && <EmptyState icon={ScrollText} title={t('audit.empty')} />}
      {data && data.content.length > 0 && (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-start text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                <tr><th className="px-4 py-3">{t('audit.date')}</th><th className="px-4 py-3">{t('audit.author')}</th><th className="px-4 py-3">{t('audit.action')}</th><th className="px-4 py-3">{t('audit.item')}</th><th className="px-4 py-3">{t('audit.details')}</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.content.map((e) => (
                  <tr key={e.id} className="align-top">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">{formatDateTime(e.occurredAt)}</td>
                    <td className="px-4 py-3">{e.actorName ?? <span className="text-slate-400">{e.actorKeycloakId}</span>}</td>
                    <td className="px-4 py-3"><Badge variant="blue">{e.action}</Badge></td>
                    <td className="px-4 py-3">{entityLabel(e.entityType)}{e.entityId != null && <span className="text-slate-400"> #{e.entityId}</span>}</td>
                    <td className="px-4 py-3"><code className="text-xs break-all text-slate-600" dir="ltr">{e.details ? JSON.stringify(e.details) : ''}</code></td>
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
