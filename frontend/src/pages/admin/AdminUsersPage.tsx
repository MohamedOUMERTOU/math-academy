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
import { formatDate, ROLE_LABELS } from '@/utils/format';
import { cn } from '@/utils/cn';
import type { AccountStatus, UserProfile, UserRole } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, cardClasses } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function AdminUsersPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'requests' ? 'requests' : 'users';
  const requests = useRoleRequests();
  const pendingCount = requests.data?.totalElements ?? 0;

  return (
    <div>
      <PageHeader title="Utilisateurs" description="Élèves, enseignants et administrateurs." />
      <Tabs value={tab} onValueChange={(v) => setParams(v === 'users' ? {} : { tab: v })}>
        <TabsList className="mb-6">
          <TabsTrigger value="users"><Users /> Tous les utilisateurs</TabsTrigger>
          <TabsTrigger value="requests"><UserCheck /> Demandes de rôle{pendingCount ? ` (${pendingCount})` : ''}</TabsTrigger>
        </TabsList>
        <TabsContent value="users"><UsersTab /></TabsContent>
        <TabsContent value="requests"><RequestsTab /></TabsContent>
      </Tabs>
    </div>
  );
}

function UsersTab() {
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
      toast.success(`${u.fullName} est maintenant ${u.status === 'ACTIVE' ? 'actif' : 'suspendu'}`);
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
    onSettled: () => setTarget(null),
  });

  return (
    <>
      <Card className="mb-6 grid gap-3 p-4 sm:grid-cols-[1fr_10rem_10rem]">
        <label className="relative">
          <span className="sr-only">Rechercher des utilisateurs</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Nom ou e-mail" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </label>
        <NativeSelect aria-label="Rôle" value={role} onChange={(e) => { setRole(e.target.value as UserRole | ''); setPage(0); }}>
          <option value="">Tous les rôles</option><option value="STUDENT">Élèves</option><option value="TEACHER">Enseignants</option><option value="ADMIN">Administrateurs</option>
        </NativeSelect>
        <NativeSelect aria-label="Statut" value={status} onChange={(e) => { setStatus(e.target.value as AccountStatus | ''); setPage(0); }}>
          <option value="">Tous les statuts</option><option value="ACTIVE">Actifs</option><option value="SUSPENDED">Suspendus</option>
        </NativeSelect>
      </Card>
      {users.isLoading && <PageSpinner />}
      {users.error && <ErrorState error={users.error} onRetry={() => users.refetch()} />}
      {users.data && users.data.content.length === 0 && <EmptyState icon={Users} title="Aucun utilisateur trouvé" />}
      {users.data && users.data.content.length > 0 && (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                <tr><th className="px-4 py-3">Utilisateur</th><th className="px-4 py-3">Rôle</th><th className="px-4 py-3">Statut</th><th className="px-4 py-3">Inscription</th><th className="px-4 py-3">Dernière connexion</th><th className="px-4 py-3 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.data.content.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3"><p className="font-medium text-slate-800">{u.fullName}</p><p className="text-xs text-slate-500">{u.email}</p></td>
                    <td className="px-4 py-3"><Badge variant={u.role === 'ADMIN' ? 'violet' : u.role === 'TEACHER' ? 'blue' : 'slate'}>{ROLE_LABELS[u.role]}</Badge></td>
                    <td className="px-4 py-3"><Badge variant={u.status === 'ACTIVE' ? 'green' : 'red'}>{u.status === 'ACTIVE' ? 'Actif' : 'Suspendu'}</Badge></td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(u.lastLoginAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" className={u.status === 'ACTIVE' ? 'text-red-600 hover:bg-red-50 hover:text-red-700' : 'text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800'} onClick={() => setTarget(u)}>
                        {u.status === 'ACTIVE' ? <><Ban className="size-4" /> Suspendre</> : <><RotateCcw className="size-4" /> Réactiver</>}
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
        title={target?.status === 'ACTIVE' ? 'Suspendre ce compte ?' : 'Réactiver ce compte ?'}
        message={target?.status === 'ACTIVE'
          ? `${target?.fullName} sera déconnecté et bloqué dans Keycloak jusqu’à sa réactivation.`
          : `${target?.fullName} pourra de nouveau se connecter.`}
        confirmLabel={target?.status === 'ACTIVE' ? 'Suspendre' : 'Réactiver'}
        loading={changeStatus.isPending}
        onConfirm={() => target && changeStatus.mutate(target)}
        onCancel={() => setTarget(null)}
      />
    </>
  );
}

function RequestsTab() {
  const { data, isLoading, error, refetch } = useRoleRequests();
  const toast = useToast();
  const queryClient = useQueryClient();
  const decide = useMutation({
    mutationFn: ({ id, approve }: { id: number; approve: boolean }) => (approve ? adminApi.approveRole(id) : adminApi.rejectRole(id)),
    onSuccess: (u, v) => {
      toast.success(v.approve ? `${u.fullName} est maintenant ${ROLE_LABELS[u.role].toLowerCase()}` : 'Demande refusée');
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (data.content.length === 0) return <EmptyState icon={UserCheck} title="Aucune demande en attente" description="Les demandes de rôle enseignant ou administrateur apparaîtront ici." />;
  return (
    <ul className="space-y-3">
      {data.content.map((u) => (
        <li key={u.id} className={cn(cardClasses, 'flex flex-col gap-4 p-5 sm:flex-row sm:items-center')}>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{u.fullName} <span className="font-normal text-slate-500">· {u.email}</span></p>
            <p className="mt-1 text-sm">Demande le rôle <Badge variant="violet">{ROLE_LABELS[u.requestedRole ?? 'STUDENT']}</Badge> (actuellement {ROLE_LABELS[u.role].toLowerCase()})</p>
            {u.roleRequestMessage && <p className="mt-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">“{u.roleRequestMessage}”</p>}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" disabled={decide.isPending} onClick={() => decide.mutate({ id: u.id, approve: false })}><X className="size-4" /> Refuser</Button>
            <Button disabled={decide.isPending} onClick={() => decide.mutate({ id: u.id, approve: true })}><Check className="size-4" /> Accepter</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
