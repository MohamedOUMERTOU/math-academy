import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LibraryBig, Plus, Search } from 'lucide-react';
import { useAdminCurricula } from '@/hooks/queries';
import { useDebounce } from '@/hooks/useDebounce';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import { CurriculumForm } from '@/components/CurriculumForm';
import { CurriculumStatusBadge } from '@/components/StatusBadges';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { formatDate, formatPrice, levelAndStream, plural } from '@/utils/format';
import type { CurriculumStatus } from '@/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';

export function AdminCurriculaPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<CurriculumStatus | ''>('');
  const [page, setPage] = useState(0);
  const [creating, setCreating] = useState(false);
  const q = useDebounce(search);
  const { data, isLoading, error, refetch } = useAdminCurricula({ q: q || undefined, status: status || undefined, page });
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: adminApi.createCurriculum,
    onSuccess: (c) => {
      toast.success('Programme créé en brouillon');
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      navigate(`/admin/curricula/${c.id}`);
    },
  });

  return (
    <div>
      <PageHeader
        title="Programmes"
        description="La structure officielle : programme → catégories → chapitres → leçons. Seuls les administrateurs peuvent la modifier."
        actions={<Button onClick={() => setCreating(true)}><Plus className="size-4" /> Nouveau programme</Button>}
      />
      <Card className="mb-6 grid gap-3 p-4 sm:grid-cols-[1fr_12rem]">
        <label className="relative">
          <span className="sr-only">Rechercher</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Rechercher" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </label>
        <NativeSelect aria-label="Statut" value={status} onChange={(e) => { setStatus(e.target.value as CurriculumStatus | ''); setPage(0); }}>
          <option value="">Tous les statuts</option><option value="DRAFT">Brouillon</option><option value="PUBLISHED">Publié</option><option value="ARCHIVED">Archivé</option>
        </NativeSelect>
      </Card>
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.content.length === 0 && <EmptyState icon={LibraryBig} title="Aucun programme" />}
      {data && data.content.length > 0 && (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                <tr><th className="px-4 py-3">Programme</th><th className="px-4 py-3">Niveau / filière</th><th className="px-4 py-3">Structure</th><th className="px-4 py-3">Prix</th><th className="px-4 py-3">Statut</th><th className="px-4 py-3">Créé le</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.content.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3"><Link to={`/admin/curricula/${c.id}`} className="font-medium text-slate-800 hover:text-brand-700">{c.title}</Link>{c.featured && <span className="ml-2 text-xs text-amber-600">★ à la une</span>}</td>
                    <td className="px-4 py-3">{levelAndStream(c.level, c.stream)}</td>
                    <td className="px-4 py-3 text-slate-600">{c.categoryCount} cat. · {c.chapterCount} chap. · {plural(c.lessonCount, 'leçon')}</td>
                    <td className="px-4 py-3">{formatPrice(c.price)}</td>
                    <td className="px-4 py-3"><CurriculumStatusBadge status={c.status} /></td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
      <Modal open={creating} onClose={() => setCreating(false)} title="Nouveau programme" size="lg">
        <CurriculumForm submitLabel="Créer" submitting={create.isPending} error={create.error ? errorMessage(create.error) : null}
          onSubmit={(b) => create.mutate(b)} />
      </Modal>
    </div>
  );
}
