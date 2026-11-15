import { useState } from 'react';
import { Lightbulb } from 'lucide-react';
import type { AnswerInput, StudentQuestion } from '@/types';
import { Markdown } from './Markdown';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { countLabel } from '@/utils/format';
import { useTranslation } from 'react-i18next';

/** Student input for one question; the prompt is rendered with KaTeX. */
export function AnswerField({ index, question: q, value, onChange }: {
  index: number;
  question: StudentQuestion;
  value: AnswerInput;
  onChange: (answer: AnswerInput) => void;
}) {
  const { t } = useTranslation();
  const [hint, setHint] = useState(false);
  const selected = value.selectedOptionIds ?? [];
  const toggle = (id: number, single: boolean) =>
    onChange({ ...value, selectedOptionIds: single ? [id] : selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id] });

  return (
    <fieldset className={cn(cardClasses, 'p-5')}>
      <legend className="sr-only">{t('answer.question', { number: index + 1 })}</legend>
      <div className="mb-3 flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">{index + 1}</span>
        <div className="min-w-0 flex-1"><Markdown compact>{q.prompt}</Markdown></div>
        <span className="shrink-0 text-xs font-medium text-slate-400">{countLabel('points', Number(q.points))}</span>
      </div>
      <div className="ps-11">
        {(q.type === 'MULTIPLE_CHOICE' || q.type === 'TRUE_FALSE') && (
          <ul className="space-y-2">
            {q.options.map((o) => {
              const single = q.type === 'TRUE_FALSE';
              const checked = selected.includes(o.id);
              return (
                <li key={o.id}>
                  <label className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 transition ${checked ? 'border-brand-400 bg-brand-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                    <input type={single ? 'radio' : 'checkbox'} name={`q-${q.id}`} checked={checked}
                      onChange={() => toggle(o.id, single)} className="size-4 accent-brand-600" />
                    <Markdown compact>{o.label}</Markdown>
                  </label>
                </li>
              );
            })}
            {q.type === 'MULTIPLE_CHOICE' && <li className="text-xs text-slate-500">{t('answer.tickAll')}</li>}
          </ul>
        )}
        {q.type === 'NUMERIC' && (
          <Input type="number" step="any" className="max-w-xs" aria-label={t('answer.answerTo', { number: index + 1 })}
            value={value.numeric ?? ''} onChange={(e) => onChange({ ...value, numeric: e.target.value === '' ? null : Number(e.target.value) })} />
        )}
        {q.type === 'EXPRESSION' && (
          <div>
            <Input className="max-w-md font-mono" aria-label={t('answer.answerTo', { number: index + 1 })} placeholder={t('answer.expressionPlaceholder')} dir="ltr"
              value={value.text ?? ''} onChange={(e) => onChange({ ...value, text: e.target.value })} />
            <p className="mt-1.5 text-xs text-slate-500">{t('answer.expressionHelp')}</p>
          </div>
        )}
        {q.type === 'TEXT' && (
          <Textarea rows={4} aria-label={t('answer.answerTo', { number: index + 1 })} placeholder={t('answer.textPlaceholder')} dir="auto"
            value={value.text ?? ''} onChange={(e) => onChange({ ...value, text: e.target.value })} />
        )}
        {q.hint && (
          <div className="mt-3">
            <Button variant="ghost" className="-ms-2 px-2 py-1 text-sm text-amber-700 hover:bg-amber-50" aria-expanded={hint} onClick={() => setHint(!hint)}>
              <Lightbulb className="size-4" /> {hint ? t('hint.hide') : t('hint.show')}
            </Button>
            {hint && <div className="mt-2 rounded-xl bg-amber-50 px-4 py-2 text-sm"><Markdown compact>{q.hint}</Markdown></div>}
          </div>
        )}
      </div>
    </fieldset>
  );
}
