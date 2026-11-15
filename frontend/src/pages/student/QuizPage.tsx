import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, PlayCircle, Send, Timer } from 'lucide-react';
import { learningApi } from '@/services/learningApi';
import { errorMessage } from '@/services/api';
import { AnswerField } from '@/components/AnswerField';
import { Markdown } from '@/components/Markdown';
import { PageHeader } from '@/components/ui/PageHeader';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { InlineError } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import type { AnswerInput, QuizAttemptStart } from '@/types';
import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';
import { Trans } from 'react-i18next';

/** Starts (or resumes) an attempt, shows a countdown to the server deadline and submits automatically at 0. */
export function QuizPage() {
  const { t } = useTranslation(['student', 'common']);
  const quizId = Number(useParams().quizId);
  const [attempt, setAttempt] = useState<QuizAttemptStart | null>(null);
  const [answers, setAnswers] = useState<Record<number, AnswerInput>>({});
  const [confirm, setConfirm] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const autoSubmitted = useRef(false);
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const start = useMutation({ mutationFn: () => learningApi.startQuiz(quizId), onSuccess: setAttempt });
  const submit = useMutation({
    mutationFn: () => learningApi.submitQuiz(attempt!.attemptId, Object.values(answers)),
    onSuccess: (r) => {
      void queryClient.invalidateQueries({ queryKey: ['student'] });
      navigate(`/student/quiz-attempts/${r.id}`, { replace: true });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  useEffect(() => {
    if (!attempt?.deadlineAt) return;
    const deadline = new Date(attempt.deadlineAt).getTime();
    const tick = () => setRemaining(Math.max(0, Math.round((deadline - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [attempt]);

  useEffect(() => {
    if (remaining === 0 && attempt && !autoSubmitted.current) {
      autoSubmitted.current = true;
      toast.info(t('quiz.timeUp'));
      submit.mutate();
    }
  }, [remaining, attempt, submit, toast]);

  if (!attempt) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Button variant="ghost" className="-ms-3 text-sm" onClick={() => navigate(-1)}><ArrowLeft className="size-4 rtl:-scale-x-100" /> {t('common:buttons.back')}</Button>
        <PageHeader title={t('quiz.title')} description={t('quiz.timerNote')} />
        <InlineError message={start.error ? errorMessage(start.error) : null} />
        <Button disabled={start.isPending} onClick={() => start.mutate()}>
          <PlayCircle className="size-4" /> {start.isPending ? t('quiz.starting') : t('quiz.start')}
        </Button>
        <p className="text-sm text-slate-500"><Trans t={t} i18nKey="quiz.alreadyDone" components={{ link: <Link to="/student/results" className="link" /> }} /></p>
      </div>
    );
  }

  const minutes = remaining == null ? null : Math.floor(remaining / 60);
  const seconds = remaining == null ? null : String(remaining % 60).padStart(2, '0');
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="sticky top-16 z-10 -mx-4 flex items-center justify-between border-b border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur">
        <p className="font-semibold">{t('quiz.attemptTitle', { title: attempt.title, number: attempt.attemptNumber })}</p>
        {remaining != null && (
          <p className={`inline-flex items-center gap-2 font-mono text-lg font-bold ${remaining < 60 ? 'text-red-600' : 'text-slate-800'}`} aria-live="polite" aria-label={t('quiz.timeLeft')} dir="ltr">
            <Timer className="size-5" /> {minutes}:{seconds}
          </p>
        )}
      </div>
      {attempt.description && <Markdown compact>{attempt.description}</Markdown>}
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setConfirm(true); }}>
        {attempt.questions.map((q, i) => (
          <AnswerField key={q.id} index={i} question={q} value={answers[q.id] ?? { questionId: q.id }}
            onChange={(a) => setAnswers((all) => ({ ...all, [q.id]: a }))} />
        ))}
        <Button type="submit" disabled={submit.isPending}><Send className="size-4" /> {t('quiz.submit')}</Button>
      </form>
      <ConfirmDialog
        open={confirm}
        tone="primary"
        title={t('quiz.confirmTitle')}
        message={t('quiz.confirmMessage')}
        confirmLabel={t('quiz.confirm')}
        loading={submit.isPending}
        onConfirm={() => { setConfirm(false); submit.mutate(); }}
        onCancel={() => setConfirm(false)}
      />
    </div>
  );
}
