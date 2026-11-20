import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Lightbulb, Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ExamSummary, LessonTip, LessonWorkspace, Series, TipInput, TipTarget } from '@/types';
import { teacherApi } from '@/services/teacherApi';
import { errorMessage } from '@/services/api';
import { Markdown } from './Markdown';
import { useToast } from './ui/Toast';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { labelClasses } from './ui/label';
import { cn } from '@/lib/utils';

const MAX_TIPS = 40;
const MAX_LENGTH = 2000;

/** What the tips can point at, so each one can be labelled ("Série 2", "Examen national 2023"). */
export interface TipTargets {
  series: Pick<Series, 'id' | 'title'>[];
  exams: Pick<ExamSummary, 'id' | 'title'>[];
  /** Online exercises (older lessons). */
  exercises: { id: number; title: string }[];
}

/** Short label of what a tip is about. A target that no longer exists reads as the course. */
export function useTipLabel(targets: TipTargets) {
  const { t } = useTranslation();
  return (tip: Pick<LessonTip, 'targetType' | 'targetId'>): string => {
    const list = tip.targetType === 'SERIES' ? targets.series : tip.targetType === 'EXAM' ? targets.exams
      : tip.targetType === 'EXERCISE' ? targets.exercises : [];
    return list.find((x) => x.id === tip.targetId)?.title ?? t('tips.course');
  };
}

export const tipsOn = (tips: LessonTip[], type: TipTarget, id: number | null = null) =>
  tips.filter((tip) => tip.targetType === type && (type === 'COURSE' || tip.targetId === id));

/** A folding yellow box with the tips about one thing (the course, a series, an exam exercise). */
export function TipBox({ tips, title, open = false }: { tips: LessonTip[]; title?: string; open?: boolean }) {
  const { t } = useTranslation();
  if (tips.length === 0) return null;
  return (
    <details open={open} className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
      <summary className="flex cursor-pointer items-center gap-2 font-semibold text-amber-900">
        <Lightbulb className="size-4 shrink-0" aria-hidden /> {title ?? t('tips.count', { count: tips.length })}
      </summary>
      <ul className="mt-2 space-y-2 ps-6 text-amber-950">
        {tips.map((tip) => <li key={tip.id} className="list-disc"><Markdown compact>{tip.body}</Markdown></li>)}
      </ul>
    </details>
  );
}

/** Every tip of the lesson, each labelled with what it is about. */
export function TipGrid({ tips, targets }: { tips: LessonTip[]; targets: TipTargets }) {
  const label = useTipLabel(targets);
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {tips.map((tip) => (
        <li key={tip.id} className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
          <p dir="auto" className="text-xs font-bold tracking-wide text-amber-800 uppercase rtl:text-right">{label(tip)}</p>
          <div className="mt-1 text-amber-950"><Markdown compact>{tip.body}</Markdown></div>
        </li>
      ))}
    </ul>
  );
}

/** Where the teacher writes the tips. Every change is saved at once into the working version of the lesson. */
export function TipsEditor({ lessonId, tips, targets, editable, onSaved }: {
  lessonId: number;
  tips: LessonTip[];
  targets: TipTargets;
  editable: boolean;
  onSaved: (w: LessonWorkspace) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const label = useTipLabel(targets);
  const [target, setTarget] = useState('COURSE');
  const [body, setBody] = useState('');
  const [editing, setEditing] = useState<{ index: number; body: string } | null>(null);

  const current: TipInput[] = tips.map(({ targetType, targetId, body }) => ({ targetType, targetId, body }));
  const save = useMutation({
    mutationFn: (next: TipInput[]) => teacherApi.saveTips(lessonId, next),
    onSuccess: (w) => { toast.success(t('tips.saved')); onSaved(w); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const busy = !editable || save.isPending;

  const add = () => {
    const [type, id] = target.split(':') as [TipTarget, string | undefined];
    save.mutate([...current, { targetType: type, targetId: id ? Number(id) : null, body: body.trim() }], {
      onSuccess: () => setBody(''),
    });
  };
  const move = (from: number, to: number) => {
    const next = [...current];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    save.mutate(next);
  };
  const update = (index: number, text: string) =>
    save.mutate(current.map((tip, i) => (i === index ? { ...tip, body: text.trim() } : tip)), { onSuccess: () => setEditing(null) });

  return (
    <div className="space-y-4">
      {tips.length === 0 ? <p className="text-sm text-slate-500">{t('tips.none')}</p> : (
        <ol className="space-y-2">
          {tips.map((tip, i) => (
            <li key={tip.id} className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span dir="auto" className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">{label(tip)}</span>
                <span className="ms-auto flex gap-1">
                  <Button variant="ghost" className="size-9 p-0" disabled={busy || i === 0} onClick={() => move(i, i - 1)} aria-label={t('tips.moveUp')}><ArrowUp className="size-4" /></Button>
                  <Button variant="ghost" className="size-9 p-0" disabled={busy || i === tips.length - 1} onClick={() => move(i, i + 1)} aria-label={t('tips.moveDown')}><ArrowDown className="size-4" /></Button>
                  <Button variant="ghost" className="size-9 p-0" disabled={busy} onClick={() => setEditing({ index: i, body: tip.body })} aria-label={t('tips.edit')}><Pencil className="size-4" /></Button>
                  <Button variant="ghost" className="size-9 p-0 text-red-600 hover:bg-red-50" disabled={busy} onClick={() => save.mutate(current.filter((_, j) => j !== i))} aria-label={t('tips.delete')}><Trash2 className="size-4" /></Button>
                </span>
              </div>
              {editing?.index === i ? (
                <div className="mt-2 space-y-2">
                  <Textarea rows={3} dir="auto" maxLength={MAX_LENGTH} aria-label={t('tips.body')} value={editing.body} onChange={(e) => setEditing({ index: i, body: e.target.value })} />
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setEditing(null)}>{t('buttons.cancel')}</Button>
                    <Button disabled={busy || !editing.body.trim()} onClick={() => update(i, editing.body)}>{t('buttons.save')}</Button>
                  </div>
                </div>
              ) : <div className="mt-2 text-amber-950"><Markdown compact>{tip.body}</Markdown></div>}
            </li>
          ))}
        </ol>
      )}

      {editable && tips.length < MAX_TIPS && (
        <form className="space-y-3 rounded-2xl border border-dashed border-brand-200 p-4" onSubmit={(e) => { e.preventDefault(); if (body.trim()) add(); }}>
          <p className="font-semibold">{t('tips.new')}</p>
          <label className="block">
            <span className={labelClasses}>{t('tips.attachedTo')}</span>
            <select className={cn('h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm')} value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="COURSE">{t('tips.course')}</option>
              {targets.series.length > 0 && (
                <optgroup label={t('tips.series')}>
                  {targets.series.map((x) => <option key={x.id} value={`SERIES:${x.id}`}>{x.title}</option>)}
                </optgroup>
              )}
              {targets.exams.length > 0 && (
                <optgroup label={t('tips.exams')}>
                  {targets.exams.map((x) => <option key={x.id} value={`EXAM:${x.id}`}>{x.title}</option>)}
                </optgroup>
              )}
              {targets.exercises.length > 0 && (
                <optgroup label={t('tips.online')}>
                  {targets.exercises.map((x) => <option key={x.id} value={`EXERCISE:${x.id}`}>{x.title}</option>)}
                </optgroup>
              )}
            </select>
          </label>
          <label className="block">
            <span className={labelClasses}>{t('tips.body')}</span>
            <Textarea rows={2} dir="auto" maxLength={MAX_LENGTH} placeholder={t('tips.placeholder')} value={body} onChange={(e) => setBody(e.target.value)} />
          </label>
          <div className="flex justify-end">
            <Button type="submit" disabled={busy || !body.trim()}><Plus className="size-4" /> {t('tips.add')}</Button>
          </div>
        </form>
      )}
      {!editable && <p className="text-sm text-amber-800">{t('tips.locked')}</p>}
    </div>
  );
}
