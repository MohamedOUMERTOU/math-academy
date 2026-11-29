import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Lightbulb, MessageSquareWarning, Pencil, Plus, Send, Trash2, Undo2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ChapterTip, TipRequest } from '@/types';
import { teacherApi } from '@/services/teacherApi';
import { errorMessage } from '@/services/api';
import { Markdown } from './Markdown';
import { ContentStatusBadge } from './StatusBadges';
import { useToast } from './ui/Toast';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { labelClasses } from './ui/label';
import { ConfirmDialog } from './ui/ConfirmDialog';

const MAX_LENGTH = 2000;

/** The tips of a chapter: each one is written, previewed and submitted on its own. */
export function ChapterTipsEditor({ chapterId, tips, submitLabel, onChanged }: {
  chapterId: number;
  tips: ChapterTip[];
  submitLabel: string;
  onChanged: () => void;
}) {
  const { t } = useTranslation(['teacher', 'common']);
  const toast = useToast();
  const [draft, setDraft] = useState<TipRequest>({ title: '', body: '' });
  const [editing, setEditing] = useState<{ id: number } & TipRequest | null>(null);
  const [toDelete, setToDelete] = useState<ChapterTip | null>(null);

  const run = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    onSuccess: () => { toast.success(t('chapterTips.saved')); onChanged(); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const busy = run.isPending;
  const valid = (x: TipRequest) => x.title.trim() !== '' && x.body.trim() !== '';

  return (
    <div className="space-y-4">
      {tips.length === 0 ? <p className="text-sm text-slate-500">{t('chapterTips.none')}</p> : (
        <ol className="space-y-3">
          {tips.map((tip, i) => {
            const locked = tip.status === 'PENDING';
            return (
              <li key={tip.id} className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
                {editing?.id === tip.id ? (
                  <TipForm value={editing} onChange={(v) => setEditing({ ...editing, ...v })}>
                    <Button variant="ghost" onClick={() => setEditing(null)}>{t('common:buttons.cancel')}</Button>
                    <Button disabled={busy || !valid(editing)}
                      onClick={() => run.mutate(() => teacherApi.updateTip(tip.id, { title: editing.title.trim(), body: editing.body.trim() }),
                        { onSuccess: () => setEditing(null) })}>
                      {t('common:buttons.save')}
                    </Button>
                  </TipForm>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <Lightbulb className="size-4 shrink-0 text-amber-600" aria-hidden />
                      <p dir="auto" className="min-w-0 flex-1 font-semibold">{tip.title}</p>
                      <ContentStatusBadge status={tip.status} />
                      <span className="flex gap-1">
                        <Button variant="ghost" className="size-9 p-0" disabled={busy || i === 0} onClick={() => run.mutate(() => teacherApi.moveTip(tip.id, -1))} aria-label={t('chapterTips.moveUp')}><ArrowUp className="size-4" /></Button>
                        <Button variant="ghost" className="size-9 p-0" disabled={busy || i === tips.length - 1} onClick={() => run.mutate(() => teacherApi.moveTip(tip.id, 1))} aria-label={t('chapterTips.moveDown')}><ArrowDown className="size-4" /></Button>
                        <Button variant="ghost" className="size-9 p-0" disabled={busy || locked} onClick={() => setEditing({ id: tip.id, title: tip.title, body: tip.body })} aria-label={t('chapterTips.edit')}><Pencil className="size-4" /></Button>
                        <Button variant="ghost" className="size-9 p-0 text-red-600 hover:bg-red-50" disabled={busy || locked} onClick={() => setToDelete(tip)} aria-label={t('chapterTips.delete')}><Trash2 className="size-4" /></Button>
                      </span>
                    </div>
                    <div className="mt-2 text-amber-950"><Markdown compact>{tip.body}</Markdown></div>
                  </>
                )}
                {tip.status === 'REJECTED' && tip.reviewComment && (
                  <p className="mt-2 flex items-start gap-2 text-xs text-red-700" dir="auto"><MessageSquareWarning className="size-4 shrink-0" /> {tip.reviewComment}</p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {(tip.status === 'DRAFT' || tip.status === 'REJECTED') && editing?.id !== tip.id && (
                    <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={busy} onClick={() => run.mutate(() => teacherApi.submitTip(tip.id))}>
                      <Send className="size-4" /> {submitLabel}
                    </Button>
                  )}
                  {locked && (
                    <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={busy} onClick={() => run.mutate(() => teacherApi.withdrawTip(tip.id))}>
                      <Undo2 className="size-4" /> {t('workspace.withdraw')}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div className="rounded-2xl border border-dashed border-amber-300 p-4">
        <p className="mb-3 font-semibold">{t('chapterTips.new')}</p>
        <TipForm value={draft} onChange={(v) => setDraft({ ...draft, ...v })}>
          <Button disabled={busy || !valid(draft)}
            onClick={() => run.mutate(() => teacherApi.createTip(chapterId, { title: draft.title.trim(), body: draft.body.trim() }),
              { onSuccess: () => setDraft({ title: '', body: '' }) })}>
            <Plus className="size-4" /> {t('chapterTips.add')}
          </Button>
        </TipForm>
      </div>

      <ConfirmDialog
        open={toDelete != null}
        title={t('chapterTips.delete')}
        message={t('chapterTips.deleteMessage', { title: toDelete?.title ?? '' })}
        confirmLabel={t('common:buttons.delete')}
        loading={run.isPending}
        onConfirm={() => toDelete && run.mutate(() => teacherApi.deleteTip(toDelete.id), { onSettled: () => setToDelete(null) })}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

/** Title and text of a tip, with a live preview of the formulas. */
function TipForm({ value, onChange, children }: { value: TipRequest; onChange: (v: Partial<TipRequest>) => void; children: React.ReactNode }) {
  const { t } = useTranslation(['teacher', 'common']);
  return (
    <div className="space-y-3">
      <label className="block"><span className={labelClasses}>{t('chapterTips.title')}</span>
        <Input dir="auto" maxLength={200} placeholder={t('chapterTips.titlePlaceholder')} value={value.title} onChange={(e) => onChange({ title: e.target.value })} /></label>
      <label className="block"><span className={labelClasses}>{t('chapterTips.body')}</span>
        <Textarea dir="auto" rows={3} maxLength={MAX_LENGTH} placeholder={t('chapterTips.bodyPlaceholder')} value={value.body}
          onChange={(e) => onChange({ body: e.target.value })} /></label>
      {value.body.trim() && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-950">
          <p className="mb-1 text-xs font-semibold text-amber-800 uppercase">{t('chapterTips.preview')}</p>
          <Markdown compact>{value.body}</Markdown>
        </div>
      )}
      <div className="flex justify-end gap-2">{children}</div>
    </div>
  );
}
