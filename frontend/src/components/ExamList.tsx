import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FileCheck2, FileText, Lock, PlayCircle, Timer } from 'lucide-react';
import type { ExamSummary } from '@/types';
import { learningApi } from '@/services/learningApi';
import { errorMessage } from '@/services/api';
import { useToast } from './ui/Toast';
import { Badge } from './ui/badge';
import { EmptyState } from './ui/EmptyState';
import { countLabel, examKindLabel, examSessionLabel, formatBytes, formatDuration } from '@/utils/format';
import { openSignedUrl } from '@/utils/openSignedUrl';
import { usePdfOpener } from '@/hooks/useFileAccess';
import { PdfEye } from './PdfPreview';
import { Button, buttonVariants } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

type Part = 'subject' | 'solution' | 'video';

/**
 * Past exams (or the contrôles of a semester) grouped by year, like the "Examens nationaux" pages students know.
 * With {@code canOpen}, the paper, solution and video open through short-lived links; otherwise they show a lock.
 */
export function ExamList({ exams, canOpen, lockedHint, extra }: {
  exams: ExamSummary[]; canOpen: boolean; lockedHint?: string;
  /** Shown at the bottom of each paper's card (the lesson page puts the tips about the paper there). */
  extra?: (exam: ExamSummary) => ReactNode;
}) {
  const toast = useToast();
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  const { openPdf, viewer } = usePdfOpener((e) => toast.error(errorMessage(e)));
  const open = (id: number, part: Part) => {
    setBusy(true);
    const exam = exams.find((x) => x.id === id);
    const title = `${exam?.title ?? ''} · ${part === 'subject' ? t('exams.subject') : t('exams.solution')}`;
    const done = part === 'video'
      ? openSignedUrl(() => learningApi.examUrl(id, part), (e) => toast.error(errorMessage(e)))
      : openPdf(['exam', id, part], title, () => learningApi.examUrl(id, part));
    void done.finally(() => setBusy(false));
  };

  if (exams.length === 0) {
    return <EmptyState icon={FileText} title={t('exams.empty')} description={t('exams.emptyHint')} />;
  }
  const years = [...new Set(exams.map((e) => e.year))].sort((a, b) => b - a);
  return (
    <div className="space-y-6">
      {viewer}
      {!canOpen && lockedHint && (
        <p className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <Lock className="size-4 shrink-0" /> {lockedHint}
        </p>
      )}
      {years.map((year) => (
        <section key={year}>
          <h3 className="mb-3 font-display text-lg font-bold">{year}</h3>
          <ul className="grid items-start gap-3 md:grid-cols-2">
            {exams.filter((e) => e.year === year).map((e) => (
              <li key={e.id} className={cn(cardClasses, 'flex flex-col gap-3 p-4')}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={e.kind === 'NATIONAL' ? 'blue' : 'violet'}>
                    {e.kind === 'CONTROL' ? t('exams.controlBadge', { number: e.controlNumber }) : examKindLabel(e.kind)}
                  </Badge>
                  {e.kind !== 'CONTROL' && <Badge variant={e.session === 'NORMAL' ? 'green' : 'amber'}>{examSessionLabel(e.session)}</Badge>}
                  {e.durationMinutes != null && <Badge><Timer className="size-3" /> {formatDuration(e.durationMinutes)}</Badge>}
                  {e.exerciseCount > 0 && <Badge>{countLabel('exercises', e.exerciseCount)}</Badge>}
                </div>
                <p className="font-semibold">{e.title}</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={!canOpen || !e.hasSubject || busy}
                    onClick={() => open(e.id, 'subject')}>
                    {canOpen ? <FileText className="size-4 text-red-500" /> : <Lock className="size-4" />} {t('exams.subject')}
                    {e.subjectSizeBytes != null && <span className="text-xs text-slate-400">{formatBytes(e.subjectSizeBytes)}</span>}
                  </Button>
                  {canOpen && e.hasSubject && <PdfEye cacheKey={['exam', e.id, 'subject']} fetchUrl={() => learningApi.examUrl(e.id, 'subject')} title={`${e.title} · ${t('exams.subject')}`} />}
                  <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={!canOpen || !e.hasSolution || busy}
                    onClick={() => open(e.id, 'solution')}>
                    {canOpen ? <FileCheck2 className="size-4 text-emerald-600" /> : <Lock className="size-4" />} {t('exams.solution')}
                    {e.solutionSizeBytes != null && <span className="text-xs text-slate-400">{formatBytes(e.solutionSizeBytes)}</span>}
                  </Button>
                  {canOpen && e.hasSolution && <PdfEye cacheKey={['exam', e.id, 'solution']} fetchUrl={() => learningApi.examUrl(e.id, 'solution')} title={`${e.title} · ${t('exams.solution')}`} />}
                  {e.hasSolutionVideo && (
                    <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={!canOpen || busy}
                      onClick={() => open(e.id, 'video')}>
                      {canOpen ? <PlayCircle className="size-4 text-brand-600" /> : <Lock className="size-4" />} {t('exams.video')}
                    </Button>
                  )}
                </div>
                {canOpen && (
                  <Link to={`/student/exams/${e.id}`} className={cn(buttonVariants(), 'self-start px-3 py-1.5 text-sm')}>
                    <Timer className="size-4" /> {t('exams.practice')}
                  </Link>
                )}
                {extra?.(e)}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
