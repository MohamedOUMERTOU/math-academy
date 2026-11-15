import { LevelGrid } from '@/components/LevelGrid';
import { PublicHero } from '@/components/PublicHero';
import { useTranslation } from 'react-i18next';

export function LevelsPage() {
  const { t } = useTranslation(['public', 'common']);
  return (
    <div className="bg-paper">
      <PublicHero eyebrow={t('levels.eyebrow')} title={t('levels.title')} intro={t('levels.intro')} />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <LevelGrid />
      </div>
    </div>
  );
}
