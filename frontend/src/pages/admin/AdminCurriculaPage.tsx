import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LibraryBig, Plus, Search } from 'lucide-react';
import { useAdminCurricula, useAdminUsers } from '@/hooks/queries';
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
import { formatDate, formatPrice, levelAndStream, countLabel } from '@/utils/format';
import type { CurriculumStatus } from '@/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { curriculumStatusLabel } from '@/utils/format';
import { useTranslation } from 'react-i18next';

export function AdminCurriculaPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<CurriculumStatus | ''>('');
  const [page, setPage] = useState(0);
  const [creating, setCreating] = useState(false);
  const q = useDebounce(search);
  const { data, isLoading, error, refetch } = useAdminCurricula({ q: q || undefined, status: status || undefined, page });
  const toast = useToast();
  const { t } = useTranslation(['admin', 'common']);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const teachers = useAdminUsers({ role: 'TEACHER', status: 'ACTIVE', size: 100 });
  const change = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => { toast.success(t('curricula.changed')); void queryClient.invalidateQueries({ queryKey: ['admin'] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const create = useMutation({
    mutationFn: adminApi.createCurriculum,
    onSuccess: (c) => {
      toast.success(t('curricula.created'));
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      navigate(`/admin/curricula/${c.id}`);
    },
  });

  return (
    <div>
      <PageHeader
        title={t('curricula.title')}
        description={t('curricula.subtitle')}
        actions={<Button onClick={() => setCreating(true)}><Plus className="size-4" /> {t('curricula.new')}</Button>}
      />
      <Card className="mb-6 grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <label className="relative">
          <span className="sr-only">{t('common:buttons.search')}</span>
          <Search className="pointer-events-none absolute top-1/2 start-3 size-4 -translate-y-1/2 text-slate-400" />
          <Input className="ps-9" placeholder={t('common:buttons.search')} value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </label>
        <NativeSelect aria-label={t('curricula.status')} value={status} onChange={(e) => { setStatus(e.target.value as CurriculumStatus | ''); setPage(0); }}>
          <option value="">{t('curricula.allStatuses')}</option><option value="DRAFT">{curriculumStatusLabel('DRAFT')}</option><option value="PUBLISHED">{curriculumStatusLabel('PUBLISHED')}</option><option value="ARCHIVED">{curriculumStatusLabel('ARCHIVED')}</option>
        </NativeSelect>
      </Card>
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.content.length === 0 && <EmptyState icon={LibraryBig} title={t('curricula.empty')} />}
      {data && data.content.length > 0 && (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-start text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                <tr><th className="px-4 py-3">{t('curricula.programme')}</th><th className="px-4 py-3">{t('curricula.levelStream')}</th><th className="px-4 py-3">{t('curricula.structure')}</th><th className="px-4 py-3">{t('curricula.price')}</th><th className="px-4 py-3">{t('curricula.status')}</th><th className="px-4 py-3">{t('curricula.enrollment')}</th><th className="px-4 py-3">{t('curricula.teacher')}</th><th className="px-4 py-3">{t('curricula.createdOn')}</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.content.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3"><Link to={`/admin/curricula/${c.id}`} className="font-medium text-slate-800 hover:text-brand-700">{c.title}</Link>{c.featured && <span className="ms-2 text-xs text-amber-600">{t('curricula.featured')}</span>}</td>
                    <td className="px-4 py-3">{levelAndStream(c.level, c.stream)}</td>
                    <td className="px-4 py-3 text-slate-600">{t('curricula.structureLine', { chapters: c.chapterCount, lessons: countLabel('lessons', c.lessonCount) })}</td>
                    <td className="px-4 py-3">{formatPrice(c.price)}</td>
                    <td className="px-4 py-3"><CurriculumStatusBadge status={c.status} /></td>
                    <td className="px-4 py-3">
                      <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap">
                        <input type="checkbox" className="size-4 accent-brand-600" checked={c.openEnrollment} disabled={change.isPending}
                          onChange={(e) => { const open = e.target.checked; change.mutate(() => adminApi.setCurriculumOptions(c.id, { openEnrollment: open })); }} />
                        <span className={c.openEnrollment ? 'font-medium text-emerald-700' : 'text-slate-600'}>
                          {c.openEnrollment ? t('curricula.enrollmentOpen') : t('curricula.enrollmentApproval')}
                        </span>
                      </label>
                    </td>
                    <td className="px-4 py-3">
                      <NativeSelect wrapperClassName="w-48" className={c.teacher ? 'py-1.5 text-xs' : 'border-amber-300 bg-amber-50 py-1.5 text-xs'}
                        aria-label={t('curricula.teacherOf', { title: c.title })} value={c.teacher?.id ?? ''} disabled={change.isPending}
                        onChange={(e) => {
                          const teacherId = e.target.value ? Number(e.target.value) : null;
                          change.mutate(() => (teacherId ? adminApi.assignTeacher(c.id, teacherId) : adminApi.revokeTeacher(c.id)));
                        }}>
                        <option value="">{t('editor.noTeacher')}</option>
                        {c.teacher && !(teachers.data?.content ?? []).some((x) => x.id === c.teacher!.id) && <option value={c.teacher.id}>{c.teacher.fullName}</option>}
                        {(teachers.data?.content ?? []).map((x) => <option key={x.id} value={x.id}>{x.fullName ?? x.email}</option>)}
                      </NativeSelect>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
      <Modal open={creating} onClose={() => setCreating(false)} title={t('curricula.new')} size="lg">
        <CurriculumForm submitLabel={t('common:buttons.create')} submitting={create.isPending} error={create.error ? errorMessage(create.error) : null}
          onSubmit={(b) => create.mutate(b)} />
      </Modal>
    </div>
  );
}
