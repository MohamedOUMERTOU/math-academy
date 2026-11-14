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

export function StudentCurriculaPage() {
  const { data, isLoading, error, refetch } = useMyEnrollments();
  const [toCancel, setToCancel] = useState<Enrollment | null>(null);
  const toast = useToast();
  const queryClient = useQueryClient();
  const cancel = useMutation({
    mutationFn: (e: Enrollment) => learningApi.cancel(e.id),
    onSuccess: () => { toast.success('Inscription annulée'); void queryClient.invalidateQueries({ queryKey: ['student'] }); },
    onError: (e) => toast.error(errorMessage(e)),
    onSettled: () => setToCancel(null),
  });

  return (
    <div>
      <PageHeader title="Mes programmes" description="Vos inscriptions et leur statut." actions={<Link to="/niveaux" className={buttonVariants({ variant: 'outline' })}>Parcourir les programmes</Link>} />
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.content.length === 0 && (
        <EmptyState icon={BookOpen} title="Aucune inscription" action={<Link to="/niveaux" className={buttonVariants()}>Trouver un programme</Link>} />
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
                <p className="mt-1 text-xs text-slate-500">Demandée le {formatDate(e.createdAt)}{e.activatedAt ? ` · validée le ${formatDate(e.activatedAt)}` : ''}</p>
                {e.decisionNote && <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">{e.decisionNote}</p>}
                {open && (
                  <div className="mt-4 flex items-center gap-3">
                    <ProgressBar value={e.progressPercent} />
                    <span className="w-12 text-right text-sm font-semibold">{e.progressPercent}%</span>
                  </div>
                )}
                <div className="mt-auto flex gap-2 pt-5">
                  {open && <Link to={`/student/curricula/${e.curriculumId}`} className={buttonVariants()}><PlayCircle className="size-4" /> Ouvrir</Link>}
                  {(e.status === 'PENDING' || e.status === 'ACTIVE') && (
                    <Button variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setToCancel(e)}>Annuler</Button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={toCancel != null}
        title="Annuler cette inscription ?"
        message={`« ${toCancel?.curriculumTitle} » : il faudra une nouvelle validation pour revenir.`}
        confirmLabel="Annuler l’inscription"
        loading={cancel.isPending}
        onConfirm={() => toCancel && cancel.mutate(toCancel)}
        onCancel={() => setToCancel(null)}
      />
    </div>
  );
}
