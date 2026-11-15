import { Link } from 'react-router-dom';
import { BookOpen, Layers } from 'lucide-react';
import type { CurriculumSummary } from '@/types';
import { CurriculumThumbnail } from './CurriculumThumbnail';
import { Badge } from './ui/badge';
import { formatPrice, levelLabel, countLabel, streamLabel } from '@/utils/format';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function CurriculumCard({ curriculum: c }: { curriculum: CurriculumSummary }) {
  return (
    <Link to={`/curricula/${c.id}`} className={cn(cardClasses, 'group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md')}>
      <div className="aspect-[16/9] overflow-hidden">
        <CurriculumThumbnail url={c.thumbnailUrl} title={c.title} id={c.id} className="transition duration-300 group-hover:scale-[1.03]" />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex flex-wrap gap-2">
          <Badge variant="violet">{levelLabel(c.level)}</Badge>
          {c.stream && <Badge variant="blue">{streamLabel(c.stream)}</Badge>}
          <Badge variant={c.free ? 'green' : 'slate'}>{formatPrice(c.price)}</Badge>
        </div>
        <h3 className="text-lg font-bold leading-snug group-hover:text-brand-700"><bdi>{c.title}</bdi></h3>
        <p dir="auto" className="mt-1.5 line-clamp-3 flex-1 text-sm text-slate-600">{c.shortDescription}</p>
        <div className="mt-4 flex items-center gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1"><Layers className="size-3.5" /> {countLabel('chapters', c.chapterCount)}</span>
          <span className="inline-flex items-center gap-1"><BookOpen className="size-3.5" /> {countLabel('lessons', c.lessonCount)}</span>
        </div>
      </div>
    </Link>
  );
}
