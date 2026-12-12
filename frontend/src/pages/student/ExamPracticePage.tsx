import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, FileCheck2, FileText, Flag, Lock, PlayCircle, Save, Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { qk, useExamPractice } from '@/hooks/queries';
import { learningApi } from '@/services/learningApi';
import { errorMessage } from '@/services/api';
import { useAuth } from '@/auth/AuthContext';
import { ExamExerciseCard } from '@/components/ExamExerciseCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { countLabel, examKindLabel, examSessionLabel, formatBytes, formatDateTime, formatDuration, formatNumber } from '@/utils/format';
import { openSignedUrl } from '@/utils/openSignedUrl';
import { usePdfOpener } from '@/hooks/useFileAccess';
import type { ExamPractice, ExamSessionInfo } from '@/types';

/** 3725000 ms → "1:02:05". */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(total / 3600)}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

/**
 * A past exam as a revision tool: its exercises with solutions, and a timed mock exam. While the mock exam runs
 * the server does not send the solutions; they appear when the student hands the paper in or the time is up.
 */
export function ExamPracticePage() {
  const id = Number(useParams().examId);
  const { t } = useTranslation(['student', 'common']);
  const { data, isLoading, error, refetch } = useExamPractice(id);
  const { hasRole } = useAuth();
  const isStudent = hasRole('STUDENT');
  const toast = useToast();
  const queryClient = useQueryClient();
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [busy, setBusy] = useState(false);
  const onError = (e: unknown) => toast.error(errorMessage(e));
  const { openPdf, viewer } = usePdfOpener(onError);
  const store = (p: ExamPractice) => {
    queryClient.setQueryData(qk.exam(id), p);
    void queryClient.invalidateQueries({ queryKey: ['student', 'exam-exercises'] });
  };
  const start = useMutation({ mutationFn: () => learningApi.startExam(id), onSuccess: store, onError });
  const finish = useMutation({
    mutationFn: (sessionId: number) => learningApi.finishExam(sessionId),
    onSuccess: store,
    onError,
    onSettled: () => setConfirmFinish(false),
  });

  // countdown on the server's clock, so a wrong phone clock does not change the time left
  const running = data?.current ?? null;
  const serverTime = data?.serverTime;
  const offset = useMemo(() => (serverTime ? Date.parse(serverTime) - Date.now() : 0), [serverTime]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const handle = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(handle);
  }, [running]);
  const remaining = running?.deadlineAt ? Date.parse(running.deadlineAt) - (now + offset) : null;
  const elapsed = running ? now + offset - Date.parse(running.startedAt) : 0;
  const timeUp = remaining != null && remaining <= 0;
  useEffect(() => {
    if (!timeUp) return;
    const handle = setTimeout(() => void refetch(), 1500);
    return () => clearTimeout(handle);
  }, [timeUp, serverTime, refetch]);

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const open = (part: 'subject' | 'solution' | 'video') => {
    setBusy(true);
    const done = part === 'video'
      ? openSignedUrl(() => learningApi.examUrl(id, part), onError)
      : openPdf(['exam', id, part], `${data.title} · ${part === 'subject' ? t('common:exams.subject') : t('common:exams.solution')}`,
        () => learningApi.examUrl(id, part));
    void done.finally(() => setBusy(false));
  };
  const last = data.history[0] ?? null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {viewer}
      <Link to={`/student/curricula/${data.curriculumId}`} className={cn(buttonVariants({ variant: 'ghost' }), '-ms-3 text-sm')}>
        <ArrowLeft className="size-4 rtl:-scale-x-100" /> {data.curriculumTitle}
      </Link>
      <PageHeader title={data.title} />
      <div className="-mt-4 flex flex-wrap items-center gap-2">
        <Badge variant={data.kind === 'NATIONAL' ? 'blue' : 'violet'}>{examKindLabel(data.kind)}</Badge>
        <Badge variant={data.session === 'NORMAL' ? 'green' : 'amber'}>{examSessionLabel(data.session)}</Badge>
        {data.durationMinutes != null && <Badge><Timer className="size-3" /> {formatDuration(data.durationMinutes)}</Badge>}
        {data.exercises.length > 0 && <Badge>{countLabel('exercises', data.exercises.length)}</Badge>}
      </div>

      {running ? (
        <Card className="sticky top-20 z-10 flex flex-wrap items-center gap-4 border-brand-200 bg-brand-50 p-5" role="timer" aria-live="off">
          <Timer className="size-6 shrink-0 text-brand-600" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-slate-600">{remaining != null ? t('exam.timeLeft') : t('exam.elapsed')}</p>
            <p className="font-display text-3xl font-bold tabular-nums" dir="ltr">{formatClock(remaining ?? elapsed)}</p>
            <p className="mt-1 text-sm text-slate-600">{timeUp ? t('exam.timeUp') : t('exam.solutionAfter')}</p>
          </div>
          <Button disabled={finish.isPending} onClick={() => setConfirmFinish(true)}><Flag className="size-4" /> {t('exam.finish')}</Button>
        </Card>
      ) : (
        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <PlayCircle className="size-6 shrink-0 text-brand-600" aria-hidden />
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold">{t('exam.modeTitle')}</h2>
            <p className="mt-0.5 text-sm text-slate-600">
              {data.durationMinutes != null ? t('exam.modeIntro', { duration: formatDuration(data.durationMinutes) }) : t('exam.modeIntroNoLimit')}
            </p>
          </div>
          {isStudent
            ? <Button disabled={start.isPending} onClick={() => start.mutate()}><PlayCircle className="size-4" /> {last ? t('exam.restart') : t('exam.start')}</Button>
            : <p className="text-sm text-slate-500">{t('exam.previewOnly')}</p>}
        </Card>
      )}

      <section className="flex flex-wrap items-center gap-2">
        <Button variant="outline" disabled={!data.hasSubject || busy} onClick={() => open('subject')}>
          <FileText className="size-4 text-red-500" /> {t('common:exams.subject')}
          {data.subjectSizeBytes != null && <span className="text-xs text-slate-400">{formatBytes(data.subjectSizeBytes)}</span>}
        </Button>
        {data.hasSolution && (
          <Button variant="outline" disabled={!data.solutionsVisible || busy} onClick={() => open('solution')}>
            {data.solutionsVisible ? <FileCheck2 className="size-4 text-emerald-600" /> : <Lock className="size-4" />} {t('common:exams.solution')}
            {data.solutionSizeBytes != null && <span className="text-xs text-slate-400">{formatBytes(data.solutionSizeBytes)}</span>}
          </Button>
        )}
        {data.hasSolutionVideo && (
          <Button variant="outline" disabled={!data.solutionsVisible || busy} onClick={() => open('video')}>
            {data.solutionsVisible ? <PlayCircle className="size-4 text-brand-600" /> : <Lock className="size-4" />} {t('common:exams.video')}
          </Button>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">{t('exam.exercises')}</h2>
        {data.exercises.length === 0
          ? <p className="text-sm text-slate-500">{t('exam.noExercises')}</p>
          : <ul className="space-y-4">{data.exercises.map((x) => <ExamExerciseCard key={x.id} exercise={x} locked={!data.solutionsVisible} />)}</ul>}
      </section>

      {isStudent && !running && last && <SelfAssessment key={last.id} exam={data} session={last} onSaved={store} />}

      {data.history.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">{t('exam.history')}</h2>
          <ul className={cn(cardClasses, 'divide-y divide-slate-100')}>
            {data.history.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <span>{formatDateTime(s.startedAt)}</span>
                {s.endedAt && <span className="text-slate-500" dir="ltr">{formatClock(Date.parse(s.endedAt) - Date.parse(s.startedAt))}</span>}
                <span className="ms-auto font-semibold">
                  {s.score != null && s.maxScore != null ? `${formatNumber(Number(s.score))} / ${formatNumber(Number(s.maxScore))}` : t('exam.notScored')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ConfirmDialog
        open={confirmFinish}
        title={t('exam.finishTitle')}
        message={t('exam.finishMessage')}
        confirmLabel={t('exam.finish')}
        loading={finish.isPending}
        onConfirm={() => running && finish.mutate(running.id)}
        onCancel={() => setConfirmFinish(false)}
      />
    </div>
  );
}

/** After the mock exam the student marks themself, exercise by exercise, with the solution in front of them. */
function SelfAssessment({ exam, session, onSaved }: { exam: ExamPractice; session: ExamSessionInfo; onSaved: (p: ExamPractice) => void }) {
  const { t } = useTranslation(['student', 'common']);
  const toast = useToast();
  const graded = exam.exercises.filter((x) => x.points != null);
  const [scores, setScores] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(session.scores).map(([k, v]) => [k, String(Number(v))])));
  const save = useMutation({
    mutationFn: () => learningApi.scoreExam(session.id,
      Object.fromEntries(Object.entries(scores).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)]))),
    onSuccess: (p) => { toast.success(t('exam.selfSaved')); onSaved(p); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (graded.length === 0) return null;
  const total = graded.reduce((sum, x) => sum + (Number(scores[x.id]) || 0), 0);
  const max = graded.reduce((sum, x) => sum + Number(x.points), 0);
  return (
    <section className={cn(cardClasses, 'p-5')}>
      <h2 className="flex items-center gap-2 font-semibold"><CheckCircle2 className="size-5 text-emerald-600" /> {t('exam.selfTitle')}</h2>
      <p className="mt-1 text-sm text-slate-600">{t('exam.selfIntro')}</p>
      <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        {graded.map((x) => (
          <label key={x.id} className="flex flex-wrap items-center gap-3 text-sm">
            <span className="min-w-0 flex-1 font-medium"><bdi>{x.title}</bdi></span>
            <Input type="number" min={0} max={Number(x.points)} step={0.25} className="w-24" value={scores[x.id] ?? ''}
              onChange={(e) => setScores({ ...scores, [x.id]: e.target.value })} />
            <span className="w-16 text-slate-500">/ {formatNumber(Number(x.points))}</span>
          </label>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="font-semibold">{t('exam.selfTotal', { score: formatNumber(total), max: formatNumber(max) })}</p>
          <Button type="submit" disabled={save.isPending}><Save className="size-4" /> {t('exam.selfSave')}</Button>
        </div>
      </form>
    </section>
  );
}
