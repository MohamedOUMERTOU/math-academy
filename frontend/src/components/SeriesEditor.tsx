import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, FileCheck2, FileText, MessageSquareWarning, Pencil, Plus, Send, Trash2, Undo2, Upload, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ChapterSeries, ExerciseDifficulty } from '@/types';
import { teacherApi } from '@/services/teacherApi';
import { learningApi } from '@/services/learningApi';
import { PdfEye } from './PdfPreview';
import { errorMessage } from '@/services/api';
import { difficultyLabel, DIFFICULTY_TONE, formatBytes } from '@/utils/format';
import { ContentStatusBadge } from './StatusBadges';
import { useToast } from './ui/Toast';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { labelClasses } from './ui/label';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { cn } from '@/lib/utils';

const DIFFICULTIES: ExerciseDifficulty[] = ['EASY', 'MEDIUM', 'HARD'];
const selectClasses = 'h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm';

interface Editing { id: number; title: string; difficulty: ExerciseDifficulty; solutionVideoUrl: string }

/**
 * The exercise series of a chapter: a statement PDF, and a solution as a PDF and/or a video link. Each series is
 * submitted on its own; any change sends a published series back to draft.
 */
export function SeriesEditor({ chapterId, series, submitLabel, onChanged }: {
  chapterId: number;
  series: ChapterSeries[];
  submitLabel: string;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState<ExerciseDifficulty>('MEDIUM');
  const [statement, setStatement] = useState<File | null>(null);
  const [solution, setSolution] = useState<File | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [toDelete, setToDelete] = useState<ChapterSeries | null>(null);

  const run = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSuccess: () => { toast.success(t('series.saved')); onChanged(); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const busy = run.isPending;

  const create = () => run.mutate(() => teacherApi.createSeries(chapterId, title.trim(), difficulty, statement!, solution), {
    onSuccess: () => { setTitle(''); setDifficulty('MEDIUM'); setStatement(null); setSolution(null); setFormKey((k) => k + 1); },
  });

  return (
    <div className="space-y-4">
      {series.length === 0 ? <p className="text-sm text-slate-500">{t('series.none')}</p> : (
        <ol className="space-y-3">
          {series.map((s, i) => {
            const locked = s.status === 'PENDING';
            return (
              <li key={s.id} className="rounded-2xl border border-slate-200 p-4">
                {editing?.id === s.id ? (
                  <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
                    <label className="block"><span className={labelClasses}>{t('series.title')}</span>
                      <Input dir="auto" maxLength={200} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></label>
                    <label className="block"><span className={labelClasses}>{t('series.difficulty')}</span>
                      <select className={selectClasses} value={editing.difficulty} onChange={(e) => setEditing({ ...editing, difficulty: e.target.value as ExerciseDifficulty })}>
                        {DIFFICULTIES.map((d) => <option key={d} value={d}>{difficultyLabel(d)}</option>)}
                      </select></label>
                    <label className="block sm:col-span-2"><span className={labelClasses}>{t('series.video')}</span>
                      <Input dir="ltr" maxLength={1000} placeholder="https://www.youtube.com/watch?v=…" value={editing.solutionVideoUrl}
                        onChange={(e) => setEditing({ ...editing, solutionVideoUrl: e.target.value })} /></label>
                    <div className="flex justify-end gap-2 sm:col-span-2">
                      <Button variant="ghost" onClick={() => setEditing(null)}>{t('buttons.cancel')}</Button>
                      <Button disabled={busy || !editing.title.trim()}
                        onClick={() => run.mutate(() => teacherApi.updateSeries(s.id, {
                          title: editing.title.trim(), difficulty: editing.difficulty, solutionVideoUrl: editing.solutionVideoUrl.trim() || null,
                        }), { onSuccess: () => setEditing(null) })}>
                        {t('buttons.save')}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-lg font-extrabold text-brand-300">{String(i + 1).padStart(2, '0')}</span>
                    <p dir="auto" className="min-w-0 flex-1 font-semibold">{s.title}</p>
                    <Badge variant={DIFFICULTY_TONE[s.difficulty]}>{difficultyLabel(s.difficulty)}</Badge>
                    <ContentStatusBadge status={s.status} />
                    <span className="flex gap-1">
                      <Button variant="ghost" className="size-9 p-0" disabled={busy || i === 0} onClick={() => run.mutate(() => teacherApi.moveSeries(s.id, -1))} aria-label={t('series.moveUp')}><ArrowUp className="size-4" /></Button>
                      <Button variant="ghost" className="size-9 p-0" disabled={busy || i === series.length - 1} onClick={() => run.mutate(() => teacherApi.moveSeries(s.id, 1))} aria-label={t('series.moveDown')}><ArrowDown className="size-4" /></Button>
                      <Button variant="ghost" className="size-9 p-0" disabled={busy || locked}
                        onClick={() => setEditing({ id: s.id, title: s.title, difficulty: s.difficulty, solutionVideoUrl: s.solutionVideoUrl ?? '' })} aria-label={t('series.edit')}><Pencil className="size-4" /></Button>
                      <Button variant="ghost" className="size-9 p-0 text-red-600 hover:bg-red-50" disabled={busy || locked} onClick={() => setToDelete(s)} aria-label={t('series.delete')}><Trash2 className="size-4" /></Button>
                    </span>
                  </div>
                )}
                {s.status === 'REJECTED' && s.reviewComment && (
                  <p className="mt-2 flex items-start gap-2 text-xs text-red-700" dir="auto"><MessageSquareWarning className="size-4 shrink-0" /> {s.reviewComment}</p>
                )}
                <div className="mt-3 grid items-start gap-2 sm:grid-cols-2">
                  <FileSlot icon={<FileText className="size-4 text-red-500" />} label={t('series.statement')} seriesId={s.id} part="statement"
                    filename={s.statementFilename} size={s.statementSizeBytes}
                    disabled={busy || locked} onPick={(f) => run.mutate(() => teacherApi.uploadSeriesFile(s.id, 'statement', f))} />
                  <FileSlot icon={<FileCheck2 className="size-4 text-emerald-600" />} label={t('series.solution')} seriesId={s.id} part="solution"
                    filename={s.solutionFilename} size={s.solutionSizeBytes}
                    disabled={busy || locked} onPick={(f) => run.mutate(() => teacherApi.uploadSeriesFile(s.id, 'solution', f))}
                    onRemove={s.solutionFilename ? () => run.mutate(() => teacherApi.removeSeriesSolution(s.id)) : undefined} />
                </div>
                {s.solutionVideoUrl && <p className="mt-2 truncate text-xs text-slate-500" dir="ltr">{t('series.video')} : {s.solutionVideoUrl}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {(s.status === 'DRAFT' || s.status === 'REJECTED') && (
                    <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={busy} onClick={() => run.mutate(() => teacherApi.submitSeries(s.id))}>
                      <Send className="size-4" /> {submitLabel}
                    </Button>
                  )}
                  {s.status === 'PENDING' && (
                    <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={busy} onClick={() => run.mutate(() => teacherApi.withdrawSeries(s.id))}>
                      <Undo2 className="size-4" /> {t('series.withdraw')}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <form key={formKey} className="space-y-3 rounded-2xl border border-dashed border-brand-200 p-4"
        onSubmit={(e) => { e.preventDefault(); if (title.trim() && statement) create(); }}>
        <p className="font-semibold">{t('series.new')}</p>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
          <label className="block"><span className={labelClasses}>{t('series.title')}</span>
            <Input dir="auto" maxLength={200} placeholder={t('series.titlePlaceholder')} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="block"><span className={labelClasses}>{t('series.difficulty')}</span>
            <select className={selectClasses} value={difficulty} onChange={(e) => setDifficulty(e.target.value as ExerciseDifficulty)}>
              {DIFFICULTIES.map((d) => <option key={d} value={d}>{difficultyLabel(d)}</option>)}
            </select></label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className={labelClasses}>{t('series.statementPdf')}</span>
            <Input type="file" accept=".pdf,application/pdf" onChange={(e) => setStatement(e.target.files?.[0] ?? null)} /></label>
          <label className="block"><span className={labelClasses}>{t('series.solutionPdf')}</span>
            <Input type="file" accept=".pdf,application/pdf" onChange={(e) => setSolution(e.target.files?.[0] ?? null)} /></label>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={busy || !title.trim() || !statement}><Plus className="size-4" /> {run.isPending ? t('buttons.sending') : t('series.add')}</Button>
        </div>
      </form>

      <ConfirmDialog
        open={toDelete != null}
        title={t('series.delete')}
        message={t('series.deleteMessage', { title: toDelete?.title ?? '' })}
        confirmLabel={t('buttons.delete')}
        loading={run.isPending}
        onConfirm={() => toDelete && run.mutate(() => teacherApi.deleteSeries(toDelete.id), { onSettled: () => setToDelete(null) })}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

/** One PDF of a series: its name and size, a button to add or replace it, and (for the solution) to remove it. */
function FileSlot({ icon, label, seriesId, part, filename, size, disabled, onPick, onRemove }: {
  icon: React.ReactNode; label: string; seriesId: number; part: 'statement' | 'solution';
  filename: string | null; size: number | null; disabled: boolean;
  onPick: (f: File) => void; onRemove?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 px-3 py-2">
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-slate-500">{label}</span>
        <span className="block truncate text-sm">{filename ?? t('series.noFile')}
          {size != null && <span className="text-xs text-slate-400"> · {formatBytes(size)}</span>}</span>
      </span>
      {filename && <PdfEye cacheKey={['series', seriesId, part]} fetchUrl={() => learningApi.seriesUrl(seriesId, part)} title={label} />}
      <label className={cn('inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg px-2 text-sm font-semibold text-brand-700 hover:bg-brand-50',
        disabled && 'pointer-events-none opacity-50')}>
        <Upload className="size-4" aria-hidden /> {filename ? t('series.replace') : t('series.addFile')}
        <input type="file" accept=".pdf,application/pdf" className="sr-only" disabled={disabled}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ''; }} />
      </label>
      {onRemove && (
        <Button variant="ghost" className="size-9 p-0 text-red-600 hover:bg-red-50" disabled={disabled} onClick={onRemove} aria-label={t('series.removeSolution')}><X className="size-4" /></Button>
      )}
    </div>
  );
}
