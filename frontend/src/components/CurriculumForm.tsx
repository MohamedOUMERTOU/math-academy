import { useState } from 'react';
import type { CurriculumRequest, MathLevel, Stream } from '@/types';
import { SelectField, TextAreaField, TextField } from './ui/FormField';
import { InlineError } from './ui/ErrorState';
import { levelLabel, LEVEL_STREAMS, MATH_LEVELS, streamLabel } from '@/utils/format';
import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';

/**
 * Title, description (Markdown), level and stream (filière), informational price and "featured" flag of a curriculum,
 * and its two rules: does content wait for an administrator, and can students join without approval.
 */
export function CurriculumForm({ initial, submitting, error, submitLabel, onSubmit }: {
  initial?: Partial<CurriculumRequest>;
  submitting: boolean;
  error?: string | null;
  submitLabel: string;
  onSubmit: (body: CurriculumRequest) => void;
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState<CurriculumRequest>({
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    level: initial?.level ?? 'SECOND_BAC',
    stream: initial?.stream ?? null,
    price: initial?.price ?? null,
    featured: initial?.featured ?? false,
    contentApprovalRequired: initial?.contentApprovalRequired ?? true,
    openEnrollment: initial?.openEnrollment ?? false,
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSubmit(form); }}>
      <TextField label={t('labels.title')} required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      <TextAreaField label={t('curriculumForm.description')} required rows={5} maxLength={5000} value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label={t('labels.level')} value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as MathLevel, stream: null })}>
          {/* A programme saved at a level no longer offered keeps it until changed */}
          {(MATH_LEVELS.includes(form.level) ? MATH_LEVELS : [...MATH_LEVELS, form.level]).map((l) => <option key={l} value={l}>{levelLabel(l)}</option>)}
        </SelectField>
        <SelectField label={t('labels.stream')} value={form.stream ?? ''} disabled={LEVEL_STREAMS[form.level].length === 0}
          onChange={(e) => setForm({ ...form, stream: (e.target.value || null) as Stream | null })}>
          <option value="">{LEVEL_STREAMS[form.level].length === 0 ? t('curriculumForm.noStream') : t('curriculumForm.chooseStream')}</option>
          {LEVEL_STREAMS[form.level].map((s) => <option key={s} value={s}>{streamLabel(s)}</option>)}
        </SelectField>
        <TextField label={t('curriculumForm.price')} type="number" min={0} step="0.01" value={form.price ?? ''}
          onChange={(e) => setForm({ ...form, price: e.target.value === '' ? null : Number(e.target.value) })}
          hint={t('curriculumForm.priceHint')} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-brand-600" checked={!!form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
        {t('curriculumForm.featured')}
      </label>
      <fieldset className="space-y-3 rounded-xl border border-slate-200 p-4">
        <legend className="px-1 text-sm font-semibold">{t('curriculumForm.rules')}</legend>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 accent-brand-600" checked={!!form.contentApprovalRequired}
            onChange={(e) => setForm({ ...form, contentApprovalRequired: e.target.checked })} />
          <span><span className="block font-medium">{t('curriculumForm.contentApproval')}</span>
            <span className="block text-slate-500">{form.contentApprovalRequired ? t('curriculumForm.contentApprovalOn') : t('curriculumForm.contentApprovalOff')}</span></span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 accent-brand-600" checked={!!form.openEnrollment}
            onChange={(e) => setForm({ ...form, openEnrollment: e.target.checked })} />
          <span><span className="block font-medium">{t('curriculumForm.openEnrollment')}</span>
            <span className="block text-slate-500">{form.openEnrollment ? t('curriculumForm.openEnrollmentOn') : t('curriculumForm.openEnrollmentOff')}</span></span>
        </label>
      </fieldset>
      <InlineError message={error} />
      <Button type="submit" disabled={submitting}>{submitting ? t('buttons.saving') : submitLabel}</Button>
    </form>
  );
}
