import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './button';
import { useTranslation } from 'react-i18next';
import { Trans } from 'react-i18next';

export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (page: number) => void }) {
  const { t } = useTranslation();
  if (totalPages <= 1) return null;
  return (
    <nav className="mt-6 flex items-center justify-between gap-4" aria-label={t('pagination.label')}>
      <Button variant="outline" disabled={page === 0} onClick={() => onChange(page - 1)}>
        <ChevronLeft className="rtl:-scale-x-100" /> {t('buttons.previous')}
      </Button>
      <span className="text-sm text-slate-500">
        <Trans i18nKey="pagination.pageOf" values={{ page: page + 1, total: totalPages }} components={{ strong: <strong className="text-slate-800" /> }} />
      </span>
      <Button variant="outline" disabled={page >= totalPages - 1} onClick={() => onChange(page + 1)}>
        {t('buttons.next')} <ChevronRight className="rtl:-scale-x-100" />
      </Button>
    </nav>
  );
}
