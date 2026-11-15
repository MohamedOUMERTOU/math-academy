import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Ban, Check, RotateCcw, Search, UserCheck, Users, X } from 'lucide-react';
import { useAdminUsers, useRoleRequests } from '@/hooks/queries';
import { useDebounce } from '@/hooks/useDebounce';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { formatDate, roleLabel } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { AccountStatus, UserProfile, UserRole } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, cardClasses } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTranslation } from 'react-i18next';
import { Trans } from 'react-i18next';

export function AdminUsersPage() {
  const { t } = useTranslation(['admin', 'common']);
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'requests' ? 'requests' : 'users';
  const requests = useRoleRequests();
  const pendingCount = requests.data?.totalElements ?? 0;

  return (
    <div>
      <PageHeader title={t('users.title')} description={t('users.subtitle')} />
      <Tabs value={tab} onValueChange={(v) => setParams(v === 'users' ? {} : { tab: v })}>
        <TabsList className="mb-6">
          <TabsTrigger value="users"><Users /> {t('users.tabAll')}</TabsTrigger>
          <TabsTrigger value="requests"><UserCheck /> {t('users.tabRequests')}{pendingCount ? ` (${pendingCount})` : ''}</TabsTrigger>
        </TabsList>
        <TabsContent value="users"><UsersTab /></TabsContent>
        <TabsContent value="requests"><RequestsTab /></TabsContent>
      </Tabs>
    </div>
  );
}

function UsersTab() {
  const { t } = useTranslation(['admin', 'common']);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<UserRole | ''>('');
  const [status, setStatus] = useState<AccountStatus | ''>('');
  const [page, setPage] = useState(0);
  const q = useDebounce(search);
  const users = useAdminUsers({ q: q || undefined, role: role || undefined, status: status || undefined, page });
  const [target, setTarget] = useState<UserProfile | null>(null);
  const toast = useToast();
  const queryClient = useQueryClient();

  const changeStatus = useMutation({
    mutationFn: (u: UserProfile) => adminApi.setUserStatus(u.id, u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'),
    onSuccess: (u) => {
      toast.success(t('users.nowStatus', { name: u.fullName, status: u.status === 'ACTIVE' ? t('users.active') : t('users.suspended') }));
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
    onSettled: () => setTarget(null),
  });

  return (
    <>
      <Card className="mb-6 grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_10rem_10rem]">
        <label className="relative">
          <span className="sr-only">{t('users.searchLabel')}</span>
          <Search className="pointer-events-none absolute top-1/2 start-3 size-4 -translate-y-1/2 text-slate-400" />
          <Input className="ps-9" placeholder={t('users.searchPlaceholder')} value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </label>
        <NativeSelect aria-label={t('users.role')} value={role} onChange={(e) => { setRole(e.target.value as UserRole | ''); setPage(0); }}>
          <option value="">{t('users.allRoles')}</option><option value="STUDENT">{t('users.roleFilter.STUDENT')}</option><option value="TEACHER">{t('users.roleFilter.TEACHER')}</option><option value="ADMIN">{t('users.roleFilter.ADMIN')}</option>
        </NativeSelect>
        <NativeSelect aria-label={t('users.status')} value={status} onChange={(e) => { setStatus(e.target.value as AccountStatus | ''); setPage(0); }}>
          <option value="">{t('users.allStatuses')}</option><option value="ACTIVE">{t('users.activeFilter')}</option><option value="SUSPENDED">{t('users.suspendedFilter')}</option>
        </NativeSelect>
      </Card>
      {users.isLoading && <PageSpinner />}
      {users.error && <ErrorState error={users.error} onRetry={() => users.refetch()} />}
      {users.data && users.data.content.length === 0 && <EmptyState icon={Users} title={t('users.empty')} />}
      {users.data && users.data.content.length > 0 && (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-start text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                <tr><th className="px-4 py-3">{t('users.user')}</th><th className="px-4 py-3">{t('users.role')}</th><th className="px-4 py-3">{t('users.status')}</th><th className="px-4 py-3">{t('users.signedUp')}</th><th className="px-4 py-3">{t('users.lastLogin')}</th><th className="px-4 py-3 text-end">{t('users.actions')}</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.data.content.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3"><p className="font-medium text-slate-800">{u.fullName}</p><p className="text-xs text-slate-500">{u.email}</p></td>
                    <td className="px-4 py-3"><Badge variant={u.role === 'ADMIN' ? 'violet' : u.role === 'TEACHER' ? 'blue' : 'slate'}>{roleLabel(u.role)}</Badge></td>
                    <td className="px-4 py-3"><Badge variant={u.status === 'ACTIVE' ? 'green' : 'red'}>{u.status === 'ACTIVE' ? t('users.activeBadge') : t('users.suspendedBadge')}</Badge></td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(u.lastLoginAt)}</td>
                    <td className="px-4 py-3 text-end">
                      <Button variant="ghost" className={u.status === 'ACTIVE' ? 'text-red-600 hover:bg-red-50 hover:text-red-700' : 'text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800'} onClick={() => setTarget(u)}>
                        {u.status === 'ACTIVE' ? <><Ban className="size-4" /> {t('users.suspend')}</> : <><RotateCcw className="size-4" /> {t('users.reactivate')}</>}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Pagination page={users.data.page} totalPages={users.data.totalPages} onChange={setPage} />
        </>
      )}
      <ConfirmDialog
        open={target != null}
        tone={target?.status === 'ACTIVE' ? 'danger' : 'primary'}
        title={target?.status === 'ACTIVE' ? t('users.suspendTitle') : t('users.reactivateTitle')}
        message={target?.status === 'ACTIVE'
          ? t('users.suspendMessage', { name: target?.fullName ?? '' })
          : t('users.reactivateMessage', { name: target?.fullName ?? '' })}
        confirmLabel={target?.status === 'ACTIVE' ? t('users.suspend') : t('users.reactivate')}
        loading={changeStatus.isPending}
        onConfirm={() => target && changeStatus.mutate(target)}
        onCancel={() => setTarget(null)}
      />
    </>
  );
}

function RequestsTab() {
  const { t } = useTranslation(['admin', 'common']);
  const { data, isLoading, error, refetch } = useRoleRequests();
  const toast = useToast();
  const queryClient = useQueryClient();
  const decide = useMutation({
    mutationFn: ({ id, approve }: { id: number; approve: boolean }) => (approve ? adminApi.approveRole(id) : adminApi.rejectRole(id)),
    onSuccess: (u, v) => {
      toast.success(v.approve ? t('users.nowRole', { name: u.fullName, role: roleLabel(u.role).toLowerCase() }) : t('users.requestRejected'));
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (data.content.length === 0) return <EmptyState icon={UserCheck} title={t('users.noRequests')} description={t('users.noRequestsHint')} />;
  return (
    <ul className="space-y-3">
      {data.content.map((u) => (
        <li key={u.id} className={cn(cardClasses, 'flex flex-col gap-4 p-5 sm:flex-row sm:items-center')}>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{u.fullName} <span className="font-normal text-slate-500">· {u.email}</span></p>
            <p className="mt-1 text-sm"><Trans t={t} i18nKey="users.requests" values={{ role: roleLabel(u.requestedRole ?? 'STUDENT'), current: roleLabel(u.role).toLowerCase() }} components={{ badge: <Badge variant="violet" /> }} /></p>
            {u.roleRequestMessage && <p className="mt-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-600" dir="auto">“{u.roleRequestMessage}”</p>}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" disabled={decide.isPending} onClick={() => decide.mutate({ id: u.id, approve: false })}><X className="size-4" /> {t('users.reject')}</Button>
            <Button disabled={decide.isPending} onClick={() => decide.mutate({ id: u.id, approve: true })}><Check className="size-4" /> {t('users.accept')}</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
