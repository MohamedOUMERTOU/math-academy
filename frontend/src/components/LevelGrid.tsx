import { Link } from 'react-router-dom';
import type { MathLevel } from '@/types';
import { levelLabel, LEVEL_STREAMS, streamLabel } from '@/utils/format';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

const SHOWN: MathLevel[] = ['PRIMARY', 'MIDDLE_SCHOOL', 'COMMON_CORE', 'FIRST_BAC', 'SECOND_BAC', 'UNIVERSITY'];

/** A symbol of what each level studies, set like a formula. */
const SYMBOL: Record<MathLevel, string> = {
  PRIMARY: '1+2', MIDDLE_SCHOOL: 'x²', COMMON_CORE: 'ƒ', FIRST_BAC: 'Σ', SECOND_BAC: '∫', UNIVERSITY: 'ℝⁿ',
};

/** Levels of the Moroccan system with their streams, each linking to the filtered catalog. */
export function LevelGrid() {
  const { t } = useTranslation();
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {SHOWN.map((level) => (
        <section key={level} className={cn(cardClasses, 'flex flex-col p-6')}>
          <Link to={`/curricula?level=${level}`} className="group flex flex-col gap-3">
            <span aria-hidden dir="ltr" className="font-formula text-3xl text-brand-600">{SYMBOL[level]}</span>
            <h3 className="text-xl font-extrabold text-ink-950 group-hover:text-brand-700">{levelLabel(level)}</h3>
          </Link>
          {LEVEL_STREAMS[level].length > 0 ? (
            <ul className="mt-4 flex flex-wrap gap-2">
              {LEVEL_STREAMS[level].map((stream) => (
                <li key={stream}>
                  <Link
                    to={`/curricula?level=${level}&stream=${stream}`}
                    className="inline-flex min-h-8 items-center rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800"
                  >
                    {streamLabel(stream)}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate-600">{t('levelGrid.commonProgram')}</p>
          )}
        </section>
      ))}
    </div>
  );
}
