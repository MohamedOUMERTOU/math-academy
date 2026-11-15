import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, GraduationCap, MessageCircleQuestion, Reply, Send, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { LessonQuestion } from '@/types';
import { useLessonQuestions } from '@/hooks/queries';
import { learningApi } from '@/services/learningApi';
import { errorMessage } from '@/services/api';
import { Markdown } from './Markdown';
import { Badge } from './ui/badge';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { EmptyState } from './ui/EmptyState';
import { Spinner } from './ui/Spinner';
import { useToast } from './ui/Toast';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { timeAgo } from '@/utils/format';

const MAX_LENGTH = 4000;

/** Every list of questions (lesson page, teacher inbox) is refreshed after a change. */
function useRefreshQuestions() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: ['questions'] });
}

/**
 * Questions and answers under a lesson. Students ask; the teacher and the other students answer.
 * Texts accept Markdown with `$…$` formulas, like lessons.
 */
export function LessonDiscussion({ lessonId, canAsk }: { lessonId: number; canAsk: boolean }) {
  const { t } = useTranslation();
  const { data, isLoading } = useLessonQuestions(lessonId);
  const [body, setBody] = useState('');
  const toast = useToast();
  const refresh = useRefreshQuestions();
  const section = useRef<HTMLElement>(null);
  const { hash } = useLocation();
  const loaded = data != null;
  // a notification links to "#questions": go there once the list is on screen
  useEffect(() => {
    if (loaded && hash === '#questions') section.current?.scrollIntoView({ block: 'start' });
  }, [loaded, hash]);

  const ask = useMutation({
    mutationFn: () => learningApi.ask(lessonId, body.trim()),
    onSuccess: () => { setBody(''); toast.success(t('discussion.posted')); refresh(); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <section ref={section} id="questions" className="scroll-mt-20">
      <h2 className="flex items-center gap-2 text-lg font-bold"><MessageCircleQuestion className="size-5 text-brand-600" /> {t('discussion.title')}</h2>
      <p className="mt-1 mb-4 text-sm text-slate-500">{t('discussion.subtitle')}</p>

      {canAsk && (
        <form className={cn(cardClasses, 'mb-5 p-4')} onSubmit={(e) => { e.preventDefault(); if (body.trim()) ask.mutate(); }}>
          <Textarea rows={3} dir="auto" maxLength={MAX_LENGTH} aria-label={t('discussion.askLabel')} placeholder={t('discussion.askPlaceholder')}
            value={body} onChange={(e) => setBody(e.target.value)} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">{t('discussion.mathHelp')} <code dir="ltr">$x^2 + 1$</code></p>
            <Button type="submit" disabled={!body.trim() || ask.isPending}><Send className="size-4 rtl:-scale-x-100" /> {t('discussion.ask')}</Button>
          </div>
        </form>
      )}

      {isLoading ? <Spinner /> : (data ?? []).length === 0 ? (
        <EmptyState icon={MessageCircleQuestion} title={t('discussion.empty')} description={canAsk ? t('discussion.emptyHint') : undefined} />
      ) : (
        <ul className="space-y-4">
          {(data ?? []).map((q) => <QuestionThread key={q.id} question={q} />)}
        </ul>
      )}
    </section>
  );
}

/** A question, its answers and a reply box. {@code context}: also show the lesson it belongs to (teacher inbox). */
export function QuestionThread({ question: q, context }: { question: LessonQuestion; context?: React.ReactNode }) {
  const { t } = useTranslation();
  const toast = useToast();
  const refresh = useRefreshQuestions();
  const [replying, setReplying] = useState(false);
  const [body, setBody] = useState('');
  const [toDelete, setToDelete] = useState<{ kind: 'question' | 'answer'; id: number } | null>(null);
  const onError = (e: unknown) => toast.error(errorMessage(e));

  const reply = useMutation({
    mutationFn: () => learningApi.answer(q.id, body.trim()),
    onSuccess: () => { setBody(''); setReplying(false); toast.success(t('discussion.replied')); refresh(); },
    onError,
  });
  const remove = useMutation({
    mutationFn: (target: { kind: 'question' | 'answer'; id: number }) =>
      target.kind === 'question' ? learningApi.deleteQuestion(target.id) : learningApi.deleteAnswer(target.id),
    onSuccess: () => { toast.success(t('discussion.deleted')); refresh(); },
    onError,
    onSettled: () => setToDelete(null),
  });

  return (
    <li className={cn(cardClasses, 'p-5')}>
      {context}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold"><bdi>{q.mine ? t('discussion.you') : q.authorName}</bdi></span>
        <span className="text-slate-400">{timeAgo(q.createdAt)}</span>
        {q.answered
          ? <Badge variant="green"><CheckCircle2 className="size-3" /> {t('discussion.answered')}</Badge>
          : <Badge variant="amber"><Clock className="size-3" /> {t('discussion.waiting')}</Badge>}
        {q.canDelete && (
          <Button variant="ghost" className="ms-auto p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
            aria-label={t('discussion.deleteQuestion')} onClick={() => setToDelete({ kind: 'question', id: q.id })}>
            <Trash2 className="size-4" />
          </Button>
        )}
      </div>
      <div className="mt-2"><Markdown compact>{q.body}</Markdown></div>

      {q.answers.length > 0 && (
        <ul className="mt-4 space-y-3 border-s-2 border-slate-100 ps-4">
          {q.answers.map((a) => (
            <li key={a.id} className={cn('rounded-xl px-4 py-3', a.byTeacher ? 'bg-violet-50' : 'bg-slate-50')}>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold"><bdi>{a.mine ? t('discussion.you') : a.authorName}</bdi></span>
                {a.byTeacher && <Badge variant="violet"><GraduationCap className="size-3" /> {t('discussion.teacher')}</Badge>}
                <span className="text-slate-400">{timeAgo(a.createdAt)}</span>
                {a.canDelete && (
                  <Button variant="ghost" className="ms-auto p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    aria-label={t('discussion.deleteAnswer')} onClick={() => setToDelete({ kind: 'answer', id: a.id })}>
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
              <div className="mt-1"><Markdown compact>{a.body}</Markdown></div>
            </li>
          ))}
        </ul>
      )}

      {replying ? (
        <form className="mt-4" onSubmit={(e) => { e.preventDefault(); if (body.trim()) reply.mutate(); }}>
          <Textarea rows={3} dir="auto" autoFocus maxLength={MAX_LENGTH} aria-label={t('discussion.replyLabel')} placeholder={t('discussion.replyPlaceholder')}
            value={body} onChange={(e) => setBody(e.target.value)} />
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => { setReplying(false); setBody(''); }}>{t('buttons.cancel')}</Button>
            <Button type="submit" disabled={!body.trim() || reply.isPending}><Send className="size-4 rtl:-scale-x-100" /> {t('discussion.sendReply')}</Button>
          </div>
        </form>
      ) : (
        <Button variant="ghost" className="mt-3 -ms-2 px-2 py-1 text-sm" onClick={() => setReplying(true)}>
          <Reply className="size-4 rtl:-scale-x-100" /> {t('discussion.reply')}
        </Button>
      )}

      <ConfirmDialog
        open={toDelete != null}
        title={toDelete?.kind === 'answer' ? t('discussion.deleteAnswer') : t('discussion.deleteQuestion')}
        message={t('discussion.deleteMessage')}
        confirmLabel={t('buttons.delete')}
        loading={remove.isPending}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
        onCancel={() => setToDelete(null)}
      />
    </li>
  );
}
