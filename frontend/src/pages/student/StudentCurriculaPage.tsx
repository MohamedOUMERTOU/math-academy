import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BookOpen, PlayCircle } from 'lucide-react';
import { useMyEnrollments } from '@/hooks/queries';
import { learningApi } from '@/services/learningApi';
import { errorMessage } from '@/services/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { CurriculumThumbnail } from '@/components/CurriculumThumbnail';
import { EnrollmentStatusBadge } from '@/components/StatusBadges';
import { formatDate } from '@/utils/format';
import type { Enrollment } from '@/types';
import { Button, buttonVariants } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

export function StudentCurriculaPage() {
  const { data, isLoading, error, refetch } = useMyEnrollments();
  const [toCancel, setToCancel] = useState<Enrollment | null>(null);
  const toast = useToast();
  const queryClient = useQueryClient();
  const { t } = useTranslation(['student', 'common']);
  const cancel = useMutation({
    mutationFn: (e: Enrollment) => learningApi.cancel(e.id),
    onSuccess: () => { toast.success(t('curricula.cancelled')); void queryClient.invalidateQueries({ queryKey: ['student'] }); },
    onError: (e) => toast.error(errorMessage(e)),
    onSettled: () => setToCancel(null),
  });

  return (
    <div>
      <PageHeader title={t('curricula.title')} description={t('curricula.subtitle')} actions={<Link to="/niveaux" className={buttonVariants({ variant: 'outline' })}>{t('curricula.browse')}</Link>} />
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.content.length === 0 && (
        <EmptyState icon={BookOpen} title={t('curricula.empty')} action={<Link to="/niveaux" className={buttonVariants()}>{t('curricula.find')}</Link>} />
      )}
      <ul className="grid gap-5 md:grid-cols-2">
        {data?.content.map((e) => {
          const open = e.status === 'ACTIVE' || e.status === 'COMPLETED';
          return (
            <li key={e.id} className={cn(cardClasses, 'flex flex-col overflow-hidden')}>
              <div className="aspect-[16/7]"><CurriculumThumbnail url={e.curriculumThumbnailUrl} title={e.curriculumTitle} id={e.curriculumId} /></div>
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-bold">{e.curriculumTitle}</h2>
                  <EnrollmentStatusBadge status={e.status} />
                </div>
                <p className="mt-1 text-xs text-slate-500">{t('curricula.requestedOn', { date: formatDate(e.createdAt) })}{e.activatedAt ? t('curricula.approvedOn', { date: formatDate(e.activatedAt) }) : ''}</p>
                {e.decisionNote && <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600" dir="auto">{e.decisionNote}</p>}
                {open && (
                  <div className="mt-4 flex items-center gap-3">
                    <ProgressBar value={e.progressPercent} />
                    <span className="shrink-0 text-end text-sm font-semibold whitespace-nowrap">{e.progressPercent}&nbsp;%</span>
                  </div>
                )}
                <div className="mt-auto flex gap-2 pt-5">
                  {open && <Link to={`/student/curricula/${e.curriculumId}`} className={buttonVariants()}><PlayCircle className="size-4" /> {t('common:buttons.open')}</Link>}
                  {(e.status === 'PENDING' || e.status === 'ACTIVE') && (
                    <Button variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setToCancel(e)}>{t('common:buttons.cancel')}</Button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={toCancel != null}
        title={t('curricula.cancelTitle')}
        message={t('curricula.cancelMessage', { title: toCancel?.curriculumTitle ?? '' })}
        confirmLabel={t('curricula.cancelConfirm')}
        loading={cancel.isPending}
        onConfirm={() => toCancel && cancel.mutate(toCancel)}
        onCancel={() => setToCancel(null)}
      />
    </div>
  );
}
