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
import { ENROLLMENT_STATUS_LABELS, formatDate } from '@/utils/format';
import type { Enrollment, EnrollmentStatus } from '@/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { labelClasses } from '@/components/ui/label';

/** Allowed next statuses (mirrors the backend transitions). */
const NEXT: Record<EnrollmentStatus, EnrollmentStatus[]> = {
  PENDING: ['ACTIVE', 'REJECTED'],
  ACTIVE: ['CANCELLED', 'COMPLETED'],
  REJECTED: ['ACTIVE'],
  CANCELLED: ['ACTIVE'],
  COMPLETED: ['ACTIVE'],
};
const ACTION_LABEL: Record<EnrollmentStatus, string> = {
  ACTIVE: 'Valider', REJECTED: 'Refuser', CANCELLED: 'Annuler', COMPLETED: 'Marquer terminée', PENDING: '',
};
/** Button label for a transition: going back to ACTIVE from a closed enrollment reopens it. */
const actionLabel = (from: EnrollmentStatus, to: EnrollmentStatus) =>
  to === 'ACTIVE' && (from === 'COMPLETED' || from === 'CANCELLED') ? 'Rouvrir' : ACTION_LABEL[to];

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
  const queryClient = useQueryClient();

  const change = useMutation({
    mutationFn: ({ e, to }: { e: Enrollment; to: EnrollmentStatus }) => adminApi.setEnrollmentStatus(e.id, to, note || undefined),
    onSuccess: (e) => { toast.success(`Inscription : ${ENROLLMENT_STATUS_LABELS[e.status].toLowerCase()}`); void queryClient.invalidateQueries({ queryKey: ['admin'] }); },
    onError: (e) => toast.error(errorMessage(e)),
    onSettled: () => { setPending(null); setNote(''); },
  });

  return (
    <div>
      <PageHeader title="Inscriptions" description="Les demandes des élèves pour suivre un programme. Les leçons s’ouvrent après votre validation." />
      <Card className="mb-6 grid gap-3 p-4 sm:grid-cols-[1fr_12rem]">
        <label className="relative">
          <span className="sr-only">Rechercher</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="E-mail, nom de l’élève ou programme" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </label>
        <NativeSelect aria-label="Statut" value={status ?? ''} onChange={(e) => { setParams(e.target.value ? { status: e.target.value } : {}); setPage(0); }}>
          <option value="">Tous les statuts</option><option value="PENDING">En attente</option><option value="ACTIVE">Actives</option>
          <option value="COMPLETED">Terminées</option><option value="REJECTED">Refusées</option><option value="CANCELLED">Annulées</option>
        </NativeSelect>
      </Card>
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.content.length === 0 && <EmptyState icon={ClipboardList} title="Aucune inscription trouvée" />}
      {data && data.content.length > 0 && (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                <tr><th className="px-4 py-3">Élève</th><th className="px-4 py-3">Programme</th><th className="px-4 py-3">Statut</th><th className="px-4 py-3">Progression</th><th className="px-4 py-3">Demandée le</th><th className="px-4 py-3 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.content.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3"><p className="font-medium text-slate-800">{e.studentName}</p><p className="text-xs text-slate-500">{e.studentEmail}</p></td>
                    <td className="px-4 py-3">{e.curriculumTitle}</td>
                    <td className="px-4 py-3"><EnrollmentStatusBadge status={e.status} /></td>
                    <td className="px-4 py-3">{e.progressPercent} %</td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(e.createdAt)}</td>
                    <td className="space-x-1 px-4 py-3 text-right whitespace-nowrap">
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
        title={`${pending ? actionLabel(pending.e.status, pending.to) : ''} cette inscription ?`}
        description={`${pending?.e.studentName} — « ${pending?.e.curriculumTitle} ». L’élève sera notifié.`}
        footer={<>
          <Button variant="outline" onClick={() => setPending(null)}>Annuler</Button>
          <Button variant={pending?.to === 'REJECTED' || pending?.to === 'CANCELLED' ? 'destructive' : 'default'}
            disabled={change.isPending} onClick={() => pending && change.mutate(pending)}>
            {pending ? actionLabel(pending.e.status, pending.to) : 'Confirmer'}
          </Button>
        </>}>
        <label className="block"><span className={labelClasses}>Note pour l’élève (facultative)</span>
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
        </label>
      </Modal>
    </div>
  );
}
