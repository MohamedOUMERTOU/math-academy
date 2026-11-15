import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Search } from 'lucide-react';
import { useAdminEnrollments } from '@/hooks/queries';
import { useDebounce } from '@/hooks/useDebounce';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { Modal } from '@/components/ui/Modal';
import { EnrollmentStatusBadge } from '@/components/StatusBadges';
import { useToast } from '@/components/ui/Toast';
import { enrollmentStatusLabel, formatDate } from '@/utils/format';
import type { Enrollment, EnrollmentStatus } from '@/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { labelClasses } from '@/components/ui/label';
import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';

/** Allowed next statuses (mirrors the backend transitions). */
const NEXT: Record<EnrollmentStatus, EnrollmentStatus[]> = {
  PENDING: ['ACTIVE', 'REJECTED'],
  ACTIVE: ['CANCELLED', 'COMPLETED'],
  REJECTED: ['ACTIVE'],
  CANCELLED: ['ACTIVE'],
  COMPLETED: ['ACTIVE'],
};

/** Button label for a transition: going back to ACTIVE from a closed enrollment reopens it. */
const actionLabel = (from: EnrollmentStatus, to: EnrollmentStatus) =>
  i18n.t(`enrollments.actionLabels.${to === 'ACTIVE' && (from === 'COMPLETED' || from === 'CANCELLED') ? 'REOPEN' : (to as Exclude<EnrollmentStatus, 'PENDING'>)}`, { ns: 'admin' });

export function AdminEnrollmentsPage() {
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') as EnrollmentStatus | null) ?? undefined;
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const q = useDebounce(search);
  const { data, isLoading, error, refetch } = useAdminEnrollments({ status, q: q || undefined, page });
  const [pending, setPending] = useState<{ e: Enrollment; to: EnrollmentStatus } | null>(null);
  const [note, setNote] = useState('');
  const toast = useToast();
  const { t } = useTranslation(['admin', 'common']);
  const queryClient = useQueryClient();

  const change = useMutation({
    mutationFn: ({ e, to }: { e: Enrollment; to: EnrollmentStatus }) => adminApi.setEnrollmentStatus(e.id, to, note || undefined),
    onSuccess: (e) => { toast.success(t('enrollments.changed', { status: enrollmentStatusLabel(e.status).toLowerCase() })); void queryClient.invalidateQueries({ queryKey: ['admin'] }); },
    onError: (e) => toast.error(errorMessage(e)),
    onSettled: () => { setPending(null); setNote(''); },
  });

  return (
    <div>
      <PageHeader title={t('enrollments.title')} description={t('enrollments.subtitle')} />
      <Card className="mb-6 grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <label className="relative">
          <span className="sr-only">{t('common:buttons.search')}</span>
          <Search className="pointer-events-none absolute top-1/2 start-3 size-4 -translate-y-1/2 text-slate-400" />
          <Input className="ps-9" placeholder={t('enrollments.searchPlaceholder')} value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </label>
        <NativeSelect aria-label={t('enrollments.status')} value={status ?? ''} onChange={(e) => { setParams(e.target.value ? { status: e.target.value } : {}); setPage(0); }}>
          <option value="">{t('enrollments.allStatuses')}</option><option value="PENDING">{t('enrollments.statusFilter.PENDING')}</option><option value="ACTIVE">{t('enrollments.statusFilter.ACTIVE')}</option>
          <option value="COMPLETED">{t('enrollments.statusFilter.COMPLETED')}</option><option value="REJECTED">{t('enrollments.statusFilter.REJECTED')}</option><option value="CANCELLED">{t('enrollments.statusFilter.CANCELLED')}</option>
        </NativeSelect>
      </Card>
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.content.length === 0 && <EmptyState icon={ClipboardList} title={t('enrollments.empty')} />}
      {data && data.content.length > 0 && (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-start text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                <tr><th className="px-4 py-3">{t('enrollments.student')}</th><th className="px-4 py-3">{t('enrollments.programme')}</th><th className="px-4 py-3">{t('enrollments.status')}</th><th className="px-4 py-3">{t('enrollments.progress')}</th><th className="px-4 py-3">{t('enrollments.requestedOn')}</th><th className="px-4 py-3 text-end">{t('enrollments.actions')}</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.content.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3"><p className="font-medium text-slate-800">{e.studentName}</p><p className="text-xs text-slate-500">{e.studentEmail}</p></td>
                    <td className="px-4 py-3">{e.curriculumTitle}</td>
                    <td className="px-4 py-3"><EnrollmentStatusBadge status={e.status} /></td>
                    <td className="px-4 py-3">{e.progressPercent} %</td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(e.createdAt)}</td>
                    <td className="space-x-1 px-4 py-3 text-end whitespace-nowrap rtl:space-x-reverse">
                      {NEXT[e.status].map((to) => (
                        <Button key={to} size="sm"
                          variant={to === 'REJECTED' || to === 'CANCELLED' ? 'ghost' : 'outline'}
                          className={to === 'REJECTED' || to === 'CANCELLED' ? 'text-red-600 hover:bg-red-50 hover:text-red-700' : undefined}
                          onClick={() => setPending({ e, to })}>
                          {actionLabel(e.status, to)}
                        </Button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
      <Modal open={pending != null} onClose={() => setPending(null)} size="sm"
        title={t('enrollments.confirmTitle', { action: pending ? actionLabel(pending.e.status, pending.to) : '' })}
        description={t('enrollments.confirmDescription', { student: pending?.e.studentName ?? '', title: pending?.e.curriculumTitle ?? '' })}
        footer={<>
          <Button variant="outline" onClick={() => setPending(null)}>{t('common:buttons.cancel')}</Button>
          <Button variant={pending?.to === 'REJECTED' || pending?.to === 'CANCELLED' ? 'destructive' : 'default'}
            disabled={change.isPending} onClick={() => pending && change.mutate(pending)}>
            {pending ? actionLabel(pending.e.status, pending.to) : t('common:buttons.confirm')}
          </Button>
        </>}>
        <label className="block"><span className={labelClasses}>{t('enrollments.note')}</span>
          <Textarea rows={2} dir="auto" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
        </label>
      </Modal>
    </div>
  );
}
