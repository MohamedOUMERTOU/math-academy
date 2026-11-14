import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Inbox, Mail } from 'lucide-react';
import { useContactMessages } from '@/hooks/queries';
import { adminApi } from '@/services/adminApi';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { Badge } from '@/components/ui/badge';
import { timeAgo } from '@/utils/format';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { cardClasses } from '@/components/ui/card';

export function AdminMessagesPage() {
  const [page, setPage] = useState(0);
  const { data, isLoading, error, refetch } = useContactMessages(page);
  const queryClient = useQueryClient();
  const handled = useMutation({ mutationFn: adminApi.markHandled, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'messages'] }) });

  return (
    <div>
      <PageHeader title="Messages de contact" description="Messages envoyés depuis le formulaire de contact." />
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.content.length === 0 && <EmptyState icon={Inbox} title="Aucun message" />}
      {data && data.content.length > 0 && (
        <>
          <ul className="space-y-3">
            {data.content.map((m) => (
              <li key={m.id} className={cn(cardClasses, 'p-5')}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{m.subject}</p>
                    <p className="text-sm text-slate-500">{m.name} · <a className="link" href={`mailto:${m.email}`}>{m.email}</a> · {timeAgo(m.createdAt)}</p>
                  </div>
                  {m.handled ? (
                    <Badge variant="green">Traité</Badge>
                  ) : (
                    <div className="flex gap-2">
                      <a href={`mailto:${m.email}?subject=Re: ${encodeURIComponent(m.subject)}`} className={cn(buttonVariants({ variant: 'outline' }), 'px-3 py-1.5')}><Mail className="size-4" /> Répondre</a>
                      <Button className="px-3 py-1.5" onClick={() => handled.mutate(m.id)}><Check className="size-4" /> Marquer comme traité</Button>
                    </div>
                  )}
                </div>
                <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{m.message}</p>
              </li>
            ))}
          </ul>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
