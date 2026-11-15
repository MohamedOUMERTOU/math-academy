import { BarChart3, CheckCircle2, Clock, Target, TriangleAlert, Users } from 'lucide-react';
import { useAssessmentStats } from '@/hooks/queries';
import { Markdown } from '@/components/Markdown';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageSpinner } from '@/components/ui/Spinner';
import { StatCard } from '@/components/ui/StatCard';
import { cn } from '@/lib/utils';
import { countLabel, EXERCISE_PASS_PCT, questionTypeLabel } from '@/utils/format';
import type { QuestionStats } from '@/types';
import { useTranslation } from 'react-i18next';
import { Trans } from 'react-i18next';

/** A question below this success rate is flagged "à retravailler". */
const REVIEW_BELOW_PCT = 50;
/** A wrong option ticked by at least this share of students is flagged as a common mistake. */
const TRAP_FROM_PCT = 30;

function tone(pct: number | null) {
  if (pct == null) return { bar: 'bg-slate-300', text: 'text-slate-500' };
  if (pct < REVIEW_BELOW_PCT) return { bar: 'bg-red-500', text: 'text-red-600' };
  if (pct < 75) return { bar: 'bg-amber-500', text: 'text-amber-600' };
  return { bar: 'bg-emerald-500', text: 'text-emerald-600' };
}

function Bar({ pct, className }: { pct: number | null; className?: string }) {
  const value = Math.max(0, Math.min(100, pct ?? 0));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${value} %`}>
      <div className={cn('h-full rounded-full', className)} style={{ width: `${value}%` }} />
    </div>
  );
}

/** Question-by-question results of a quiz or an exercise, for its teacher. */
export function AssessmentStatsPanel({ kind, id }: { kind: 'quizzes' | 'exercises'; id: number }) {
  const { t } = useTranslation();
  const { data, isLoading, error, refetch } = useAssessmentStats(kind, id);
  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (data.students === 0) {
    return <EmptyState icon={BarChart3} title={t('stats.empty')} description={t('stats.emptyHint')} />;
  }

  const answered = data.questions.filter((q) => q.successPct != null);
  // "La plus difficile" only when one question is clearly below all the others (no tie)
  const lowest = Math.min(...answered.map((q) => q.successPct ?? 100));
  const atLowest = answered.filter((q) => (q.successPct ?? 100) === lowest);
  const hardest = answered.length > 1 && atLowest.length === 1 ? atLowest[0] : null;
  const toReview = answered.filter((q) => (q.successPct ?? 100) < REVIEW_BELOW_PCT).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Users} label={t('stats.students')} value={data.students} hint={countLabel('copies', data.attempts)} accent="blue" />
        <StatCard icon={Target} label={t('stats.averageFirst')} value={data.averageFirstPct == null ? '—' : `${data.averageFirstPct} %`} accent="violet" />
        <StatCard icon={CheckCircle2} label={kind === 'quizzes' ? t('stats.passedQuiz') : t('stats.passedExercise', { pct: EXERCISE_PASS_PCT })}
          value={`${data.passPct} %`} hint={t('stats.passedHint', { passed: data.passedStudents, total: data.students })} accent="green" />
        <StatCard icon={TriangleAlert} label={t('stats.toReview')} value={toReview} hint={t('stats.toReviewHint', { pct: REVIEW_BELOW_PCT })} accent="amber" />
      </div>
      <p className="text-sm text-slate-500">
        <Trans i18nKey="stats.firstAttemptNote" components={{ strong: <strong /> }} />
      </p>
      <ol className="space-y-4">
        {data.questions.map((q, i) => (
          <QuestionCard key={q.id} q={q} index={i + 1} hardest={hardest?.id === q.id} />
        ))}
      </ol>
    </div>
  );
}

function QuestionCard({ q, index, hardest }: { q: QuestionStats; index: number; hardest: boolean }) {
  const { t } = useTranslation();
  const colors = tone(q.successPct);
  return (
    <li>
      <Card className={cn('p-5', q.successPct != null && q.successPct < REVIEW_BELOW_PCT && 'border-red-200')}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{t('stats.question', { number: index })}</span>
          <Badge variant="slate">{questionTypeLabel(q.type)}</Badge>
          {hardest && <Badge variant="red">{t('stats.hardest')}</Badge>}
          {!hardest && q.successPct != null && q.successPct < REVIEW_BELOW_PCT && <Badge variant="amber">{t('stats.review')}</Badge>}
        </div>
        <div className="mt-2"><Markdown compact>{q.prompt}</Markdown></div>

        <div className="mt-4 grid gap-1.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
          <Bar pct={q.successPct} className={colors.bar} />
          <p className="text-sm">
            <span className={cn('font-bold', colors.text)}>{q.successPct == null ? '—' : `${q.successPct} %`}</span>
            <span className="text-slate-500">{t('stats.correctAnswers', { correct: q.correct, answered: q.answered })}</span>
          </p>
        </div>
        {q.type === 'TEXT' && q.averagePointsPct != null && (
          <p className="mt-2 text-sm text-slate-600">{t('stats.averagePoints', { pct: q.averagePointsPct })}</p>
        )}
        {q.awaitingCorrection > 0 && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-amber-700">
            <Clock className="size-4" /> {t('count.answersToGrade', { count: q.awaitingCorrection })}
          </p>
        )}

        {q.options.length > 0 && (
          <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4" aria-label={t('stats.chosenAnswers')}>
            {q.options.map((o) => {
              const trap = !o.correct && (o.chosenPct ?? 0) >= TRAP_FROM_PCT;
              return (
                <li key={o.id} className="grid gap-1 sm:grid-cols-[minmax(0,1fr)_10rem_7rem] sm:items-center sm:gap-4">
                  <div className="flex min-w-0 items-center gap-2 text-sm">
                    {o.correct
                      ? <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-label={t('stats.rightAnswer')} />
                      : <span className="size-4 shrink-0" aria-hidden />}
                    <div className={cn('min-w-0', o.correct && 'font-semibold')}><Markdown compact>{o.label}</Markdown></div>
                    {trap && <Badge variant="red">{t('stats.trap')}</Badge>}
                  </div>
                  <Bar pct={o.chosenPct} className={o.correct ? 'bg-emerald-500' : trap ? 'bg-red-400' : 'bg-slate-300'} />
                  <p className="text-sm text-slate-500 sm:text-end">{o.chosenPct ?? 0} % · {o.chosen}</p>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </li>
  );
}
