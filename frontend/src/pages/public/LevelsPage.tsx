import { LevelGrid } from '@/components/LevelGrid';
import { useTranslation } from 'react-i18next';

export function LevelsPage() {
  const { t } = useTranslation(['public', 'common']);
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <p className="text-sm font-semibold tracking-wider text-brand-600 uppercase">{t('levels.eyebrow')}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{t('levels.title')}</h1>
      <p className="mt-2 mb-10 max-w-2xl text-slate-600">{t('levels.intro')}</p>
      <LevelGrid />
    </div>
  );
}
