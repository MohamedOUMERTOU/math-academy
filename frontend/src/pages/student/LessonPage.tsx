import { Link, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Dumbbell, Timer } from 'lucide-react';
import { useLessonView } from '@/hooks/queries';
import { learningApi } from '@/services/learningApi';
import { errorMessage } from '@/services/api';
import { useAuth } from '@/auth/AuthContext';
import { Markdown } from '@/components/Markdown';
import { ResourceViewer } from '@/components/ResourceViewer';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/Toast';
import { DIFFICULTY_LABELS, DIFFICULTY_TONE, formatDuration, plural } from '@/utils/format';
import { Button, buttonVariants } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/** Lesson reader: published content, files, exercises, quizzes and previous / next navigation. */
export function LessonPage() {
  const id = Number(useParams().lessonId);
  const { data, isLoading, error, refetch } = useLessonView(id);
  const { hasRole } = useAuth();
  const isStudent = hasRole('STUDENT');
  const toast = useToast();
  const queryClient = useQueryClient();
  const complete = useMutation({
    mutationFn: () => learningApi.complete(id),
    onSuccess: (p) => {
      toast.success(p.curriculumCompleted ? 'Programme terminé, félicitations ! 🎉' : `Leçon terminée · ${p.progressPercent} % du programme`);
      void queryClient.invalidateQueries({ queryKey: ['student'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  const l = data.lesson;

  return (
    <article className="mx-auto max-w-4xl space-y-8">
      <nav className="text-sm text-slate-500" aria-label="Fil d’Ariane">
        <Link to={`/student/curricula/${l.curriculumId}`} className="link">{l.curriculumTitle}</Link>
        <span className="mx-2">/</span>{l.categoryName}<span className="mx-2">/</span>{l.chapterTitle}
      </nav>

      <header>
        <h1 className="text-3xl font-bold tracking-tight">{l.lessonTitle}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span className="inline-flex items-center gap-1"><Clock className="size-4" /> {formatDuration(data.estimatedMinutes)}</span>
          {data.completed && <Badge variant="green"><CheckCircle2 className="size-3" /> Terminée</Badge>}
        </p>
        {l.lessonSummary && <p className="mt-3 text-lg text-slate-600">{l.lessonSummary}</p>}
      </header>

      <section className={cn(cardClasses, 'px-6 py-8 sm:px-10')}><Markdown>{data.bodyMarkdown}</Markdown></section>

      {data.resources.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Ressources</h2>
          <ResourceViewer resources={data.resources} />
        </section>
      )}

      {(data.exercises.length > 0 || data.quizzes.length > 0) && (
        <section className="grid gap-4 md:grid-cols-2">
          {data.exercises.map((e) => (
            <Link key={`e${e.id}`} to={`/student/exercises/${e.id}`} className={cn(cardClasses, 'flex items-start gap-4 p-5 hover:border-brand-200')}>
              <Dumbbell className="mt-0.5 size-5 text-brand-600" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{e.title}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <Badge variant={DIFFICULTY_TONE[e.difficulty]}>{DIFFICULTY_LABELS[e.difficulty]}</Badge>
                  {plural(e.questionCount, 'question')}
                  {e.bestScore != null && <span className="font-semibold text-slate-700">meilleure note {Number(e.bestScore)} / {Number(e.maxScore)}</span>}
                </p>
              </div>
            </Link>
          ))}
          {data.quizzes.map((q) => (
            <Link key={`q${q.id}`} to={`/student/quizzes/${q.id}`} className={cn(cardClasses, 'flex items-start gap-4 p-5 hover:border-violet-200')}>
              <Timer className="mt-0.5 size-5 text-violet-600" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{q.title}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {plural(q.questionCount, 'question')} · {q.timeLimitMinutes ? `${q.timeLimitMinutes} min` : 'sans limite de temps'} · {q.attemptsUsed}/{q.maxAttempts} tentatives
                </p>
                {q.bestScorePct != null && (
                  <p className={`mt-1 text-xs font-semibold ${q.passed ? 'text-emerald-600' : 'text-red-600'}`}>Meilleure note {q.bestScorePct} %</p>
                )}
              </div>
            </Link>
          ))}
        </section>
      )}

      <footer className="flex flex-col gap-4 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
        {data.previousLessonId ? (
          <Link to={`/student/lessons/${data.previousLessonId}`} className={buttonVariants({ variant: 'ghost' })}><ArrowLeft className="size-4" /> {data.previousLessonTitle}</Link>
        ) : <span />}
        <div className="flex flex-wrap gap-3">
          {isStudent && !data.completed && (
            <Button variant="outline" disabled={complete.isPending} onClick={() => complete.mutate()}>
              <CheckCircle2 className="size-4" /> Marquer comme terminée
            </Button>
          )}
          {data.nextLessonId && (
            <Link to={`/student/lessons/${data.nextLessonId}`} className={buttonVariants()}>{data.nextLessonTitle} <ArrowRight className="size-4" /></Link>
          )}
        </div>
      </footer>
    </article>
  );
}
