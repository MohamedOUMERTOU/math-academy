import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Layers } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { CurriculumSummary } from '@/types';
import { CurriculumThumbnail } from './CurriculumThumbnail';
import { Badge } from './ui/badge';
import { formatPrice, levelLabel, countLabel, streamLabel } from '@/utils/format';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function CurriculumCard({ curriculum: c }: { curriculum: CurriculumSummary }) {
  const { t } = useTranslation();
  return (
    <Link to={`/curricula/${c.id}`}
      className={cn(cardClasses, 'group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-8px_rgba(11,21,51,0.18)]')}>
      <div className="relative aspect-[16/7] overflow-hidden">
        <CurriculumThumbnail url={c.thumbnailUrl} title={c.title} id={c.id} />
        <span className="absolute end-3 top-3 rounded-md bg-white px-2 py-1 text-xs font-bold text-ink-950">{levelLabel(c.level)}</span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        {c.stream && <Badge variant="blue" className="mb-2">{streamLabel(c.stream)}</Badge>}
        <h3 className="text-lg leading-snug font-bold text-ink-950 group-hover:text-brand-700"><bdi>{c.title}</bdi></h3>
        <p dir="auto" className="mt-1.5 line-clamp-3 flex-1 text-sm text-slate-600">{c.shortDescription}</p>
        <div className="mt-3 flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1"><Layers className="size-3.5" aria-hidden /> {countLabel('chapters', c.chapterCount)}</span>
          <span className="inline-flex items-center gap-1"><BookOpen className="size-3.5" aria-hidden /> {countLabel('lessons', c.lessonCount)}</span>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
          <span className={cn('font-display text-lg font-extrabold', c.free ? 'text-emerald-700' : 'text-ink-950')}>{formatPrice(c.price)}</span>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
            {t('buttons.view')} <ArrowRight className="size-4 rtl:-scale-x-100" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}
