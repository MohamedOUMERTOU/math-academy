import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircleQuestion } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTeacherQuestions } from '@/hooks/queries';
import { QuestionThread } from '@/components/LessonDiscussion';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/button';

/** Questions students asked under the teacher's lessons; those still waiting for the teacher come first. */
export function TeacherQuestionsPage() {
  const { t } = useTranslation(['teacher', 'common']);
  const { data, isLoading, error, refetch } = useTeacherQuestions();
  const [all, setAll] = useState(false);
  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;
  const waiting = data.filter((q) => !q.answered);
  const shown = all ? data : waiting;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('questions.title')} description={t('questions.subtitle')} />
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label={t('questions.filter')}>
        <Button variant={all ? 'outline' : 'default'} aria-pressed={!all} onClick={() => setAll(false)}>{t('questions.toAnswer', { count: waiting.length })}</Button>
        <Button variant={all ? 'default' : 'outline'} aria-pressed={all} onClick={() => setAll(true)}>{t('questions.all', { count: data.length })}</Button>
      </div>
      {shown.length === 0 ? (
        <EmptyState icon={MessageCircleQuestion} title={all ? t('questions.empty') : t('questions.noneWaiting')} description={t('questions.emptyHint')} />
      ) : (
        <ul className="space-y-4">
          {shown.map((q) => (
            <QuestionThread key={q.id} question={q} context={
              <p className="mb-2 text-xs text-slate-500">
                <Link to={`/student/lessons/${q.lessonId}#questions`} className="link font-semibold"><bdi>{q.lessonTitle}</bdi></Link>
                <span className="mx-1.5">·</span><bdi>{q.curriculumTitle}</bdi>
              </p>
            } />
          ))}
        </ul>
      )}
    </div>
  );
}
