import { useState } from 'react';
import { ChevronsDown, StepForward } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Markdown } from './Markdown';
import { Button } from '@/components/ui/button';

/**
 * Splits a worked solution into steps: one per paragraph (blank line). A `$$ … $$` formula or a code block that
 * contains a blank line stays in one piece.
 */
export function splitSteps(text: string): string[] {
  const steps: string[] = [];
  let current = '';
  for (const part of text.trim().split(/\n[ \t]*\n/)) {
    current = current ? `${current}\n\n${part}` : part;
    const open = (current.match(/\$\$/g)?.length ?? 0) % 2 === 1 || (current.match(/^```/gm)?.length ?? 0) % 2 === 1;
    if (!open && current.trim()) {
      steps.push(current);
      current = '';
    }
  }
  if (current.trim()) steps.push(current);
  return steps;
}

/**
 * A worked solution. With {@code stepwise} (the student got the question wrong) the steps appear one at a time, so
 * the student can stop as soon as they see how to go on by themself.
 */
export function SolutionSteps({ text, stepwise }: { text: string; stepwise?: boolean }) {
  const { t } = useTranslation();
  const steps = splitSteps(text);
  const [shown, setShown] = useState(1);
  if (!stepwise || steps.length < 2) return <Markdown compact>{text}</Markdown>;
  const visible = Math.min(shown, steps.length);
  return (
    <div>
      <ol className="space-y-2">
        {steps.slice(0, visible).map((step, i) => (
          <li key={i} className="flex gap-3">
            <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-white text-xs font-bold text-slate-600 ring-1 ring-slate-200">{i + 1}</span>
            <div className="min-w-0 flex-1"><Markdown compact>{step}</Markdown></div>
          </li>
        ))}
      </ol>
      {visible < steps.length && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="outline" className="px-3 py-1.5 text-sm" onClick={() => setShown(visible + 1)}>
            <StepForward className="size-4 rtl:-scale-x-100" /> {t('solution.next', { shown: visible, total: steps.length })}
          </Button>
          <Button variant="ghost" className="px-2 py-1 text-sm" onClick={() => setShown(steps.length)}>
            <ChevronsDown className="size-4" /> {t('solution.showAll')}
          </Button>
        </div>
      )}
    </div>
  );
}
