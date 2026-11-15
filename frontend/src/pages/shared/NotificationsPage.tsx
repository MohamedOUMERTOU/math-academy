import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BellOff, CheckCheck } from 'lucide-react';
import { useNotifications } from '@/hooks/queries';
import { userApi } from '@/services/userApi';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { Badge } from '@/components/ui/badge';
import { notificationTypeLabel, timeAgo } from '@/utils/format';
import { cn } from '@/utils/cn';
import { Button } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { useTranslation } from 'react-i18next';

export function NotificationsPage() {
  const [page, setPage] = useState(0);
  const { data, isLoading, error, refetch } = useNotifications(page);
  const queryClient = useQueryClient();
  const { t } = useTranslation(['account', 'common']);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['notifications'] });

  const markRead = useMutation({ mutationFn: userApi.markRead, onSuccess: invalidate });
  const markAll = useMutation({ mutationFn: userApi.markAllRead, onSuccess: invalidate });

  return (
    <div>
      <PageHeader
        title={t('notifications.title')}
        actions={
          <Button variant="outline" onClick={() => markAll.mutate()} disabled={markAll.isPending}>
            <CheckCheck className="size-4" /> {t('notifications.markAll')}
          </Button>
        }
      />
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.content.length === 0 && <EmptyState icon={BellOff} title={t('notifications.empty')} description={t('notifications.emptyHint')} />}
      {data && data.content.length > 0 && (
        <>
          <ul className={cn(cardClasses, 'divide-y divide-slate-100')}>
            {data.content.map((n) => (
              <li key={n.id} className={cn('flex items-start gap-4 p-4', !n.read && 'bg-brand-50/40')}>
                <span className={cn('mt-2 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-violet-500')} aria-label={n.read ? undefined : t('notifications.unread')} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-800" dir="auto">{n.title}</p>
                    <Badge variant="slate">{notificationTypeLabel(n.type)}</Badge>
                  </div>
                  <p className="mt-0.5 text-sm text-slate-600" dir="auto">{n.message}</p>
                  <div className="mt-2 flex items-center gap-4 text-xs text-slate-500">
                    <span>{timeAgo(n.createdAt)}</span>
                    {n.link && <Link to={n.link} className="link" onClick={() => !n.read && markRead.mutate(n.id)}>{t('common:buttons.open')}</Link>}
                    {!n.read && <button type="button" className="link" onClick={() => markRead.mutate(n.id)}>{t('notifications.markRead')}</button>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
