import { useState, type ReactNode } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ExamExercise } from '@/types';
import { Markdown } from './Markdown';
import { Badge } from './ui/badge';
import { Button } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { countLabel } from '@/utils/format';

/**
 * One exercise of a past exam: statement, then the solution behind a button so the student tries first.
 * {@code locked}: a mock exam is running on this paper, the solution is not available yet.
 */
export function ExamExerciseCard({ exercise: x, locked, header }: { exercise: ExamExercise; locked?: boolean; header?: ReactNode }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <li className={cn(cardClasses, 'p-5')}>
      {header}
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold"><bdi>{x.title}</bdi></h3>
        {x.chapterTitle && <Badge variant="blue"><bdi>{x.chapterTitle}</bdi></Badge>}
        {x.points != null && <span className="ms-auto text-sm font-medium text-slate-500">{countLabel('points', Number(x.points))}</span>}
      </div>
      {x.statement
        ? <div className="mt-3"><Markdown compact>{x.statement}</Markdown></div>
        : <p className="mt-2 text-sm text-slate-500">{t('examExercise.seeSubject')}</p>}
      {locked && x.hasSolution && (
        <p className="mt-3 flex items-center gap-2 text-sm text-slate-500"><Lock className="size-4 shrink-0" /> {t('examExercise.solutionLocked')}</p>
      )}
      {!locked && x.solution && (
        <div className="mt-3">
          <Button variant="outline" className="px-3 py-1.5 text-sm" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <EyeOff className="size-4" /> : <Eye className="size-4" />} {open ? t('solution.hide') : t('solution.show')}
          </Button>
          {open && <div className="mt-3 rounded-xl bg-emerald-50/60 px-4 py-3"><Markdown compact>{x.solution}</Markdown></div>}
        </div>
      )}
    </li>
  );
}
