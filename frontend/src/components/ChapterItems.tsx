import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Dumbbell, FileCheck2, FileText, Lightbulb, PlayCircle, Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ChapterSeries, ChapterTip, ExerciseSummary, QuizSummary } from '@/types';
import { learningApi } from '@/services/learningApi';
import { errorMessage } from '@/services/api';
import { openSignedUrl } from '@/utils/openSignedUrl';
import { usePdfOpener } from '@/hooks/useFileAccess';
import { countLabel, difficultyLabel, DIFFICULTY_TONE, EXERCISE_PASS_PCT, formatBytes, formatDuration } from '@/utils/format';
import { Markdown } from './Markdown';
import { PdfEye } from './PdfPreview';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { cardClasses } from './ui/card';
import { useToast } from './ui/Toast';
import { cn } from '@/lib/utils';

/** Same threshold as the server: the best graded attempt reaches EXERCISE_PASS_PCT of the points. */
export function exercisePassed(best: number | null, max: number | null): boolean {
  if (best == null || max == null || Number(max) === 0) return false;
  return (Number(best) * 100) / Number(max) >= EXERCISE_PASS_PCT - 0.5;
}

/** The chapter's quizzes and online exercises, with the student's results. */
export function AssessmentCards({ quizzes, exercises }: { quizzes: QuizSummary[]; exercises: ExerciseSummary[] }) {
  const { t } = useTranslation(['student', 'common']);
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {quizzes.map((q) => (
        <li key={`q${q.id}`}>
          <Link to={`/student/quizzes/${q.id}`} className={cn(cardClasses, 'flex h-full items-start gap-4 p-5 hover:border-brand-200')}>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><Timer className="size-5" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <p dir="auto" className="font-semibold text-ink-950 rtl:text-right">{q.title}</p>
              <p className="mt-1 text-xs text-slate-500">
                {countLabel('questions', q.questionCount)} · {q.timeLimitMinutes ? formatDuration(q.timeLimitMinutes) : t('lesson.noTimeLimit')} · {t('lesson.attemptsUsed', { used: q.attemptsUsed, max: q.maxAttempts })}
              </p>
              {q.bestScorePct != null && (
                <p className={`mt-1 text-xs font-semibold ${q.passed ? 'text-emerald-600' : 'text-red-600'}`}>{t('lesson.bestPct', { pct: q.bestScorePct })}</p>
              )}
            </div>
          </Link>
        </li>
      ))}
      {exercises.map((e) => (
        <li key={`e${e.id}`}>
          <Link to={`/student/exercises/${e.id}`} className={cn(cardClasses, 'flex h-full items-start gap-4 p-5 hover:border-brand-200')}>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><Dumbbell className="size-5" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <p dir="auto" className="font-semibold text-ink-950 rtl:text-right">{e.title}</p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <Badge variant={DIFFICULTY_TONE[e.difficulty]}>{difficultyLabel(e.difficulty)}</Badge>
                {countLabel('questions', e.questionCount)}
                {e.bestScore != null && (
                  <span className={cn('font-semibold', exercisePassed(e.bestScore, e.maxScore) ? 'text-emerald-600' : 'text-slate-700')}>
                    {exercisePassed(e.bestScore, e.maxScore) && <CheckCircle2 className="me-0.5 inline size-3.5 align-[-2px]" />}
                    {t('lesson.bestScore', { score: Number(e.bestScore), max: Number(e.maxScore) })}
                  </span>
                )}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The chapter's exercise series: statement, then solution (PDF and/or video), each through a short-lived link. */
export function SeriesCards({ series }: { series: ChapterSeries[] }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {series.map((s) => <li key={s.id}><SeriesCard series={s} /></li>)}
    </ul>
  );
}

function SeriesCard({ series }: { series: ChapterSeries }) {
  const { t } = useTranslation(['student', 'common']);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { openPdf, viewer } = usePdfOpener((e) => toast.error(errorMessage(e)));
  const open = (part: 'statement' | 'solution' | 'video') => {
    setBusy(true);
    const done = part === 'video'
      ? openSignedUrl(() => learningApi.seriesUrl(series.id, part), (e) => toast.error(errorMessage(e)))
      : openPdf(['series', series.id, part], `${series.title} · ${part === 'statement' ? t('lesson.statement') : t('lesson.solution')}`,
        () => learningApi.seriesUrl(series.id, part));
    void done.finally(() => setBusy(false));
  };
  return (
    <div className={cn(cardClasses, 'flex h-full flex-col gap-3 p-5')}>
      {viewer}
      <div className="flex items-start gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-red-50 text-red-600"><FileText className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p dir="auto" className="font-semibold text-ink-950 rtl:text-right">{series.title}</p>
          <p className="mt-1"><Badge variant={DIFFICULTY_TONE[series.difficulty]}>{difficultyLabel(series.difficulty)}</Badge></p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {series.statementFilename && (
          <>
            <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={busy} onClick={() => open('statement')}>
              <FileText className="size-4 text-red-500" /> {t('lesson.statement')}
              {series.statementSizeBytes != null && <span className="text-xs text-slate-400">{formatBytes(series.statementSizeBytes)}</span>}
            </Button>
            <PdfEye cacheKey={['series', series.id, 'statement']} fetchUrl={() => learningApi.seriesUrl(series.id, 'statement')} title={t('lesson.statement')} />
          </>
        )}
        {series.solutionFilename && (
          <>
            <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={busy} onClick={() => open('solution')}>
              <FileCheck2 className="size-4 text-emerald-600" /> {t('lesson.solution')}
              {series.solutionSizeBytes != null && <span className="text-xs text-slate-400">{formatBytes(series.solutionSizeBytes)}</span>}
            </Button>
            <PdfEye cacheKey={['series', series.id, 'solution']} fetchUrl={() => learningApi.seriesUrl(series.id, 'solution')} title={t('lesson.solution')} />
          </>
        )}
        {series.solutionVideoUrl && (
          <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={busy} onClick={() => open('video')}>
            <PlayCircle className="size-4 text-brand-600" /> {t('chapter.solutionVideo')}
          </Button>
        )}
      </div>
    </div>
  );
}

/** The chapter's tips, as yellow cards. */
export function TipCards({ tips }: { tips: ChapterTip[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {tips.map((tip) => (
        <li key={tip.id} className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
          <p dir="auto" className="flex items-center gap-2 font-bold text-amber-900 rtl:text-right">
            <Lightbulb className="size-4 shrink-0" aria-hidden /> {tip.title}
          </p>
          <div className="mt-2 text-amber-950"><Markdown compact>{tip.body}</Markdown></div>
        </li>
      ))}
    </ul>
  );
}
