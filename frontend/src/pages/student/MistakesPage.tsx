import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Lightbulb, NotebookPen, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMistakes } from '@/hooks/queries';
import { Markdown } from '@/components/Markdown';
import { SolutionSteps } from '@/components/SolutionSteps';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button, buttonVariants } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { timeAgo } from '@/utils/format';
import type { Mistake } from '@/types';

/**
 * Error notebook: the questions the student got wrong the last time they did each exercise. Those answered a few
 * days ago come first — that is when trying again helps most. Redoing the exercise correctly removes them.
 */
export function MistakesPage() {
  const { t } = useTranslation(['student', 'common']);
  const { data, isLoading, error, refetch } = useMistakes();
  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  const due = data.filter((m) => m.due);
  const recent = data.filter((m) => !m.due);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('mistakes.title')} description={t('mistakes.subtitle')} />
      {data.length === 0 ? (
        <EmptyState icon={NotebookPen} title={t('mistakes.empty')} description={t('mistakes.emptyHint')} />
      ) : (
        <div className="space-y-10">
          {due.length > 0 && <Group title={t('mistakes.dueTitle')} hint={t('mistakes.dueHint')} mistakes={due} />}
          {recent.length > 0 && <Group title={t('mistakes.recentTitle')} hint={t('mistakes.recentHint')} mistakes={recent} />}
        </div>
      )}
    </div>
  );
}

function Group({ title, hint, mistakes }: { title: string; hint: string; mistakes: Mistake[] }) {
  return (
    <section>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 mb-4 text-sm text-slate-500">{hint}</p>
      <ul className="space-y-4">{mistakes.map((m) => <MistakeCard key={m.answer.questionId} mistake={m} />)}</ul>
    </section>
  );
}

function MistakeCard({ mistake: m }: { mistake: Mistake }) {
  const { t } = useTranslation(['student', 'common']);
  const [hint, setHint] = useState(false);
  const [solution, setSolution] = useState(false);
  const a = m.answer;
  const chosen = a.options.filter((o) => a.selectedOptionIds?.includes(o.id)).map((o) => o.label);
  const given = a.options.length > 0 ? chosen.join(' ; ') : a.type === 'NUMERIC' ? (a.givenNumeric == null ? '' : String(Number(a.givenNumeric))) : a.givenText ?? '';
  return (
    <li className={cn(cardClasses, 'p-5')}>
      <p className="text-xs text-slate-500">
        <Link to={`/student/chapters/${m.chapterId}?tab=quiz`} className="link"><bdi>{m.chapterTitle}</bdi></Link>
        <span className="mx-1.5">·</span><bdi>{m.exerciseTitle}</bdi>
        <span className="mx-1.5">·</span>{timeAgo(m.answeredAt)}
      </p>
      <div className="mt-2"><Markdown compact>{a.prompt}</Markdown></div>
      <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm">
        <span className="text-slate-500">{t('mistakes.yourAnswer')} </span>
        {given ? <Markdown compact className="inline-block align-top">{given}</Markdown> : <span className="text-slate-500">{t('mistakes.noAnswer')}</span>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {m.hint && (
          <Button variant="outline" className="px-3 py-1.5 text-sm" aria-expanded={hint} onClick={() => setHint(!hint)}>
            <Lightbulb className="size-4 text-amber-500" /> {hint ? t('common:hint.hide') : t('common:hint.show')}
          </Button>
        )}
        <Button variant="outline" className="px-3 py-1.5 text-sm" aria-expanded={solution} onClick={() => setSolution(!solution)}>
          {solution ? <EyeOff className="size-4" /> : <Eye className="size-4" />} {solution ? t('common:solution.hide') : t('common:solution.show')}
        </Button>
        <Link to={`/student/exercises/${m.exerciseId}`} className={cn(buttonVariants(), 'px-3 py-1.5 text-sm')}>
          <RotateCcw className="size-4" /> {t('mistakes.redo')}
        </Link>
      </div>
      {hint && m.hint && <div className="mt-3 rounded-xl bg-amber-50 px-4 py-2 text-sm"><Markdown compact>{m.hint}</Markdown></div>}
      {solution && (
        <div className="mt-3 rounded-xl bg-emerald-50/60 px-4 py-3 text-sm">
          {a.expectedAnswer && (
            <div className="mb-2"><span className="text-slate-500">{t('common:result.expected')}</span>
              <Markdown compact className="inline-block align-top font-semibold">{a.expectedAnswer}</Markdown></div>
          )}
          {a.explanation && <SolutionSteps text={a.explanation} stepwise />}
        </div>
      )}
    </li>
  );
}
