import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LibraryBig, Search } from 'lucide-react';
import { useCatalog } from '@/hooks/queries';
import { useDebounce } from '@/hooks/useDebounce';
import { CurriculumCard } from '@/components/CurriculumCard';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { levelLabel, LEVEL_STREAMS, MATH_LEVELS, streamLabel } from '@/utils/format';
import type { MathLevel, Stream } from '@/types';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { useTranslation } from 'react-i18next';

/** Catalog filtered by level and stream; the filters live in the URL (?level=SECOND_BAC&stream=SCIENCES_ECONOMIQUES). */
export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const level = (params.get('level') as MathLevel | null) ?? undefined;
  const stream = (params.get('stream') as Stream | null) ?? undefined;
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const q = useDebounce(search);
  const { t } = useTranslation(['public', 'common']);
  const { data, isLoading, error, refetch } = useCatalog({ q: q || undefined, level, stream, page });

  const setFilter = (next: { level?: string; stream?: string }) => {
    const p: Record<string, string> = {};
    if (next.level) p.level = next.level;
    if (next.stream) p.stream = next.stream;
    setParams(p);
    setPage(0);
  };
  const streams = level ? LEVEL_STREAMS[level] : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="mb-8">
        <p className="text-sm font-semibold tracking-wider text-brand-600 uppercase">{t('catalog.eyebrow')}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          {level ? levelLabel(level) : t('catalog.all')}{stream ? ` · ${streamLabel(stream)}` : ''}
        </h1>
        <p className="mt-2 max-w-2xl text-slate-600">{t('catalog.intro')}</p>
      </div>
      <Card className="mb-8 grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_13rem_17rem]">
        <label className="relative">
          <span className="sr-only">{t('common:buttons.search')}</span>
          <Search className="pointer-events-none absolute top-1/2 start-3 size-4 -translate-y-1/2 text-slate-400" />
          <Input className="ps-9" placeholder={t('catalog.searchPlaceholder')} value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </label>
        <NativeSelect aria-label={t('common:labels.level')} value={level ?? ''} onChange={(e) => setFilter({ level: e.target.value })}>
          <option value="">{t('catalog.allLevels')}</option>
          {MATH_LEVELS.map((l) => <option key={l} value={l}>{levelLabel(l)}</option>)}
        </NativeSelect>
        <NativeSelect aria-label={t('common:labels.stream')} value={stream ?? ''} disabled={streams.length === 0}
          onChange={(e) => setFilter({ level, stream: e.target.value })}>
          <option value="">{streams.length === 0 ? t('catalog.noStream') : t('catalog.allStreams')}</option>
          {streams.map((s) => <option key={s} value={s}>{streamLabel(s)}</option>)}
        </NativeSelect>
      </Card>
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.content.length === 0 && (
        <EmptyState icon={LibraryBig} title={t('catalog.empty')} description={t('catalog.emptyHint')} />
      )}
      {data && data.content.length > 0 && (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.content.map((c) => <CurriculumCard key={c.id} curriculum={c} />)}
          </div>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
