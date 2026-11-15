import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { OptionInput, Question, QuestionInput, QuestionType } from '@/types';
import { Markdown } from './Markdown';
import { QUESTION_TYPES, questionTypeLabel } from '@/utils/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label, labelClasses } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import i18n from '@/i18n';
import { useTranslation } from 'react-i18next';
import { Trans } from 'react-i18next';

/** True / false options are written in the teacher's interface language (they become lesson content). */
const trueFalse = (): OptionInput[] => [
  { label: i18n.t('questionEditor.true'), correct: true },
  { label: i18n.t('questionEditor.false'), correct: false },
];

export function emptyQuestion(type: QuestionType = 'MULTIPLE_CHOICE'): QuestionInput {
  return {
    type,
    prompt: '',
    points: 1,
    expectedNumeric: null,
    tolerance: null,
    expectedText: null,
    expectedExpression: null,
    explanation: null,
    hint: null,
    options: type === 'TRUE_FALSE' ? trueFalse() : type === 'MULTIPLE_CHOICE'
      ? [{ label: '', correct: true }, { label: '', correct: false }] : [],
  };
}

/** Existing question → editable input. */
export function toQuestionInput(q: Question): QuestionInput {
  return {
    type: q.type,
    prompt: q.prompt,
    points: Number(q.points),
    expectedNumeric: q.expectedNumeric == null ? null : Number(q.expectedNumeric),
    tolerance: q.tolerance == null ? null : Number(q.tolerance),
    expectedText: q.expectedText,
    expectedExpression: q.expectedExpression,
    explanation: q.explanation,
    hint: q.hint,
    options: q.options.map((o) => ({ label: o.label, correct: !!o.correct })),
  };
}

/**
 * Edits the questions of an exercise or quiz. Prompts, options and explanations accept Markdown with $…$ formulas.
 * {@code allowText}: open (TEXT) questions exist in exercises only — quizzes are scored automatically.
 * {@code hints}: exercises also take a hint the student may reveal before answering.
 */
export function QuestionEditor({ value, onChange, allowText, hints }: {
  value: QuestionInput[];
  onChange: (questions: QuestionInput[]) => void;
  allowText: boolean;
  hints?: boolean;
}) {
  const { t } = useTranslation();
  const types = QUESTION_TYPES.filter((type) => allowText || type !== 'TEXT');
  const update = (i: number, patch: Partial<QuestionInput>) => onChange(value.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  const move = (i: number, delta: number) => {
    const next = [...value];
    const [item] = next.splice(i, 1);
    next.splice(i + delta, 0, item);
    onChange(next);
  };

  return (
    <div className="space-y-5">
      {value.map((q, i) => (
        <fieldset key={i} className="rounded-2xl border border-slate-200 bg-white p-5">
          <legend className="sr-only">{t('questionEditor.question', { number: i + 1 })}</legend>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <span className="grid size-8 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">{i + 1}</span>
            <NativeSelect
              className="w-auto"
              aria-label={t('labels.questionType')}
              value={q.type}
              onChange={(e) => {
                const type = e.target.value as QuestionType;
                update(i, { ...emptyQuestion(type), prompt: q.prompt, points: q.points, explanation: q.explanation, hint: q.hint });
              }}
            >
              {types.map((type) => <option key={type} value={type}>{questionTypeLabel(type)}</option>)}
            </NativeSelect>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              {t('questionEditor.points')}
              <Input type="number" min={0} max={1000} step={0.5} className="w-24" value={q.points}
                onChange={(e) => update(i, { points: Number(e.target.value) })} />
            </label>
            <div className="ms-auto flex gap-1">
              <Button variant="ghost" className="p-2" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t('buttons.moveUp')}><ArrowUp className="size-4" /></Button>
              <Button variant="ghost" className="p-2" disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label={t('buttons.moveDown')}><ArrowDown className="size-4" /></Button>
              <Button variant="ghost" className="p-2 text-red-600 hover:bg-red-50" disabled={value.length === 1}
                onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={t('questionEditor.deleteQuestion', { number: i + 1 })}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>

          <Label htmlFor={`prompt-${i}`}>{t('questionEditor.prompt')}</Label>
          <Textarea id={`prompt-${i}`} rows={2} className="font-mono" value={q.prompt}
            onChange={(e) => update(i, { prompt: e.target.value })} placeholder={t('questionEditor.promptPlaceholder')} dir="auto" />
          {q.prompt.trim() && <div className="mt-2 rounded-xl bg-slate-50 px-4 py-2"><Markdown compact>{q.prompt}</Markdown></div>}

          <div className="mt-4">
            {(q.type === 'MULTIPLE_CHOICE' || q.type === 'TRUE_FALSE') && (
              <OptionsEditor
                options={q.options ?? []}
                single={q.type === 'TRUE_FALSE'}
                fixed={q.type === 'TRUE_FALSE'}
                onChange={(options) => update(i, { options })}
              />
            )}
            {q.type === 'NUMERIC' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block"><span className={labelClasses}>{t('questionEditor.expectedNumber')}</span>
                  <Input type="number" step="any" value={q.expectedNumeric ?? ''}
                    onChange={(e) => update(i, { expectedNumeric: e.target.value === '' ? null : Number(e.target.value) })} />
                </label>
                <label className="block"><span className={labelClasses}>{t('questionEditor.tolerance')}</span>
                  <Input type="number" step="any" min={0} value={q.tolerance ?? ''} placeholder={t('questionEditor.tolerancePlaceholder')}
                    onChange={(e) => update(i, { tolerance: e.target.value === '' ? null : Number(e.target.value) })} />
                </label>
              </div>
            )}
            {q.type === 'EXPRESSION' && (
              <label className="block"><span className={labelClasses}>{t('questionEditor.expectedExpression')}</span>
                <Input className="font-mono" value={q.expectedExpression ?? ''} placeholder="x^2 + 2x + 1" dir="ltr"
                  onChange={(e) => update(i, { expectedExpression: e.target.value })} />
                <span className="mt-1.5 block text-xs text-slate-500">
                  <Trans i18nKey="questionEditor.expressionHelp" components={{ code: <code dir="ltr" /> }} />
                </span>
              </label>
            )}
            {q.type === 'TEXT' && (
              <label className="block"><span className={labelClasses}>{t('questionEditor.modelAnswer')}</span>
                <Textarea rows={2} value={q.expectedText ?? ''}
                  onChange={(e) => update(i, { expectedText: e.target.value })} />
              </label>
            )}
          </div>

          {hints && (
            <label className="mt-4 block"><span className={labelClasses}>{t('questionEditor.hint')}</span>
              <Textarea rows={2} dir="auto" value={q.hint ?? ''} placeholder={t('questionEditor.hintPlaceholder')}
                onChange={(e) => update(i, { hint: e.target.value })} />
            </label>
          )}
          <label className="mt-4 block"><span className={labelClasses}>{t('questionEditor.explanation')}</span>
            <Textarea rows={3} dir="auto" value={q.explanation ?? ''}
              onChange={(e) => update(i, { explanation: e.target.value })} />
            <span className="mt-1.5 block text-xs text-slate-500">{t('questionEditor.explanationHelp')}</span>
          </label>
        </fieldset>
      ))}
      <Button variant="outline" onClick={() => onChange([...value, emptyQuestion()])}>
        <Plus className="size-4" /> {t('questionEditor.addQuestion')}
      </Button>
    </div>
  );
}

function OptionsEditor({ options, single, fixed, onChange }: {
  options: OptionInput[];
  single: boolean;
  fixed: boolean;
  onChange: (options: OptionInput[]) => void;
}) {
  const { t } = useTranslation();
  const setCorrect = (i: number, correct: boolean) =>
    onChange(options.map((o, j) => (single ? { ...o, correct: j === i } : j === i ? { ...o, correct } : o)));
  return (
    <div>
      <p className={labelClasses}>{single ? t('questionEditor.options') : t('questionEditor.optionsMulti')}</p>
      <ul className="space-y-2">
        {options.map((o, i) => (
          <li key={i} className="flex items-center gap-3">
            <input
              type={single ? 'radio' : 'checkbox'}
              checked={o.correct}
              onChange={(e) => setCorrect(i, e.target.checked)}
              aria-label={t('questionEditor.optionCorrect', { number: i + 1 })}
              className="size-4 accent-brand-600"
            />
            <Input value={o.label} disabled={fixed} placeholder={t('questionEditor.option', { number: i + 1 })}
              onChange={(e) => onChange(options.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
            {!fixed && (
              <Button variant="ghost" className="p-2 text-red-600 hover:bg-red-50" disabled={options.length <= 2}
                onClick={() => onChange(options.filter((_, j) => j !== i))} aria-label={t('questionEditor.deleteOption', { number: i + 1 })}>
                <Trash2 className="size-4" />
              </Button>
            )}
          </li>
        ))}
      </ul>
      {!fixed && options.length < 10 && (
        <Button variant="ghost" className="mt-2 text-sm" onClick={() => onChange([...options, { label: '', correct: false }])}>
          <Plus className="size-4" /> {t('questionEditor.addOption')}
        </Button>
      )}
    </div>
  );
}
