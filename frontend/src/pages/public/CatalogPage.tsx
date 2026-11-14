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
import { LEVEL_LABELS, LEVEL_STREAMS, MATH_LEVELS, STREAM_LABELS } from '@/utils/format';
import type { MathLevel, Stream } from '@/types';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';

/** Catalog filtered by level and stream; the filters live in the URL (?level=SECOND_BAC&stream=SCIENCES_ECONOMIQUES). */
export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const level = (params.get('level') as MathLevel | null) ?? undefined;
  const stream = (params.get('stream') as Stream | null) ?? undefined;
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const q = useDebounce(search);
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
        <p className="text-sm font-semibold tracking-wider text-brand-600 uppercase">Programmes</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          {level ? LEVEL_LABELS[level] : 'Tous les programmes'}{stream ? ` · ${STREAM_LABELS[stream]}` : ''}
        </h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          Chaque programme suit le découpage officiel en catégories, chapitres et leçons. Après validation de votre inscription par
          l’académie, vous accédez aux leçons, exercices, quiz et examens corrigés.
        </p>
      </div>
      <Card className="mb-8 grid gap-3 p-4 md:grid-cols-[1fr_13rem_17rem]">
        <label className="relative">
          <span className="sr-only">Rechercher</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <Input className="pl-9" placeholder="Rechercher un programme" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </label>
        <NativeSelect aria-label="Niveau" value={level ?? ''} onChange={(e) => setFilter({ level: e.target.value })}>
          <option value="">Tous les niveaux</option>
          {MATH_LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABELS[l]}</option>)}
        </NativeSelect>
        <NativeSelect aria-label="Filière" value={stream ?? ''} disabled={streams.length === 0}
          onChange={(e) => setFilter({ level, stream: e.target.value })}>
          <option value="">{streams.length === 0 ? 'Pas de filière à ce niveau' : 'Toutes les filières'}</option>
          {streams.map((s) => <option key={s} value={s}>{STREAM_LABELS[s]}</option>)}
        </NativeSelect>
      </Card>
      {isLoading && <PageSpinner />}
      {error && <ErrorState error={error} onRetry={() => refetch()} />}
      {data && data.content.length === 0 && (
        <EmptyState icon={LibraryBig} title="Aucun programme trouvé" description="Essayez un autre niveau, une autre filière ou une autre recherche." />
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
