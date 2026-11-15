import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings } from 'lucide-react';
import { qk, useSettings } from '@/hooks/queries';
import { adminApi } from '@/services/adminApi';
import { errorMessage } from '@/services/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/utils/format';
import { Card } from '@/components/ui/card';
import { useTranslation } from 'react-i18next';

export function AdminSettingsPage() {
  const { data, isLoading, error, refetch } = useSettings();
  const toast = useToast();
  const { t } = useTranslation(['admin', 'common']);
  const queryClient = useQueryClient();
  const update = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) => adminApi.updateSetting(key, value),
    onSuccess: () => { toast.success(t('settings.saved')); void queryClient.invalidateQueries({ queryKey: qk.settings }); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div>
      <PageHeader title={t('settings.title')} description={t('settings.subtitle')} />
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      <div className="space-y-4">
        {data?.map((s) => (
          <Card key={s.key} className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
            <Settings className="size-6 shrink-0 text-brand-600" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{s.key === 'content.approval-required' ? t('settings.approvalTitle') : s.key}</p>
              <p className="text-sm text-slate-600">{s.key === 'content.approval-required' ? t('settings.approvalText') : s.description}</p>
              <p className="mt-1 text-xs text-slate-400">{t('settings.lastChange', { date: formatDate(s.updatedAt) })}</p>
            </div>
            {s.value === 'true' || s.value === 'false' ? (
              <label className="flex items-center gap-3 text-sm font-medium">
                <input type="checkbox" className="size-5 accent-brand-600" checked={s.value === 'true'} disabled={update.isPending}
                  onChange={(e) => update.mutate({ key: s.key, value: String(e.target.checked) })} />
                {s.value === 'true' ? t('settings.required') : t('settings.direct')}
              </label>
            ) : <code className="rounded bg-slate-100 px-2 py-1 text-sm">{s.value}</code>}
          </Card>
        ))}
      </div>
    </div>
  );
}
