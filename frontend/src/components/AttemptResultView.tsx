import type { ReactNode } from 'react';
import { CheckCircle2, Clock, EyeOff, XCircle } from 'lucide-react';
import type { AnswerResult, AttemptResult } from '@/types';
import { Markdown } from './Markdown';
import { SolutionSteps } from './SolutionSteps';
import { AttemptStatusBadge } from './StatusBadges';
import { Badge } from './ui/badge';
import { formatDate } from '@/utils/format';
import { Card, cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

const fmt = (n: number | null | undefined) => (n == null ? '—' : String(Number(n)));

/** Score summary and per-question correction. {@code renderExtra} lets the teacher add a correction form. */
export function AttemptResultView({ result, renderExtra }: { result: AttemptResult; renderExtra?: (a: AnswerResult) => ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center gap-6 p-6">
        <div>
          <p className="text-sm text-slate-500">{t('result.score')}</p>
          <p className="font-display text-3xl font-bold">
            {fmt(result.score)} <span className="text-lg text-slate-400">/ {fmt(result.maxScore)}</span>
          </p>
        </div>
        {result.scorePct != null && (
          <div>
            <p className="text-sm text-slate-500">{t('result.percentage')}</p>
            <p className="font-display text-3xl font-bold">{result.scorePct} %</p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <AttemptStatusBadge status={result.status} kind={result.kind} />
          {result.passed != null && <Badge variant={result.passed ? 'green' : 'red'}>{result.passed ? t('result.passed') : t('result.failed')}</Badge>}
          {result.kind === 'QUIZ' && <Badge>{t('result.attempt', { number: result.attemptNumber })}</Badge>}
        </div>
        <p className="ms-auto text-sm text-slate-500">{result.studentName} · {formatDate(result.submittedAt)}</p>
      </Card>

      {result.status === 'EXPIRED' && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {t('result.expired')}
        </p>
      )}
      {!result.answersVisible && (
        <p className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          <EyeOff className="size-4" /> {t('result.answersHidden')}
        </p>
      )}

      <ol className="space-y-4">
        {result.answers.map((a, i) => (
          <li key={a.questionId} className={cn(cardClasses, 'p-5')}>
            <div className="flex items-start gap-3">
              <StatusIcon answer={a} />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-4">
                  <p className="text-xs font-semibold text-slate-400 uppercase">{t('answer.question', { number: i + 1 })}</p>
                  <span className="text-sm font-semibold">{a.awaitingCorrection ? '…' : fmt(a.points)} / {fmt(a.maxPoints)}</span>
                </div>
                <Markdown compact>{a.prompt}</Markdown>

                {a.options.length > 0 ? (
                  <ul className="mt-3 space-y-1.5">
                    {a.options.map((o) => {
                      const chosen = a.selectedOptionIds?.includes(o.id);
                      return (
                        <li key={o.id} className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
                          o.correct ? 'border-emerald-300 bg-emerald-50' : chosen ? 'border-red-200 bg-red-50' : 'border-slate-200'}`}>
                          <span className="w-16 shrink-0 text-xs font-semibold text-slate-500">{chosen ? t('result.yourChoice') : ''}</span>
                          <Markdown compact>{o.label}</Markdown>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm">
                    <span className="text-slate-500">{t('result.yourAnswer')}</span>
                    {a.type === 'NUMERIC' ? fmt(a.givenNumeric) : a.type === 'EXPRESSION'
                      ? <code className="rounded bg-slate-100 px-1.5 py-0.5">{a.givenText ?? '—'}</code>
                      : <span className="whitespace-pre-wrap">{a.givenText ?? '—'}</span>}
                  </p>
                )}

                {a.expectedAnswer && a.options.length === 0 && (
                  <p className="mt-1 text-sm"><span className="text-slate-500">{t('result.expected')}</span>
                    {a.type === 'TEXT' ? <span className="whitespace-pre-wrap">{a.expectedAnswer}</span> : <code className="rounded bg-emerald-50 px-1.5 py-0.5">{a.expectedAnswer}</code>}
                  </p>
                )}
                {a.correctorComment && (
                  <p className="mt-3 rounded-xl bg-violet-50 px-3 py-2 text-sm text-violet-900"><strong>{t('result.teacher')}</strong> {a.correctorComment}</p>
                )}
                {a.explanation && (
                  <div className="mt-3 rounded-xl bg-slate-50 px-4 py-2 text-sm"><SolutionSteps text={a.explanation} stepwise={a.correct === false} /></div>
                )}
                {renderExtra?.(a)}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function StatusIcon({ answer }: { answer: AnswerResult }) {
  const { t } = useTranslation();
  if (answer.awaitingCorrection) return <Clock className="mt-0.5 size-5 shrink-0 text-amber-500" aria-label={t('result.awaiting')} />;
  if (answer.correct) return <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-500" aria-label={t('result.correct')} />;
  return <XCircle className="mt-0.5 size-5 shrink-0 text-red-500" aria-label={t('result.incorrect')} />;
}
