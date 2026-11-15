import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useExamExercises } from '@/hooks/queries';
import { ExamExerciseCard } from '@/components/ExamExerciseCard';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { SelectField } from '@/components/ui/FormField';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { countLabel } from '@/utils/format';

const NO_CHAPTER = 'none';

/** "All the limits exercises of past exams": the exam exercises of a curriculum, filtered by chapter. */
export function ExamRevisionPage() {
  const curriculumId = Number(useParams().curriculumId);
  const { t } = useTranslation(['student', 'common']);
  const { data, isLoading, error, refetch } = useExamExercises(curriculumId);
  const [params, setParams] = useSearchParams();
  const chapter = params.get('chapter') ?? '';

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const chapters = new Map<number, string>();
  data.forEach((i) => { if (i.exercise.chapterId != null) chapters.set(i.exercise.chapterId, i.exercise.chapterTitle ?? ''); });
  const hasUntagged = data.some((i) => i.exercise.chapterId == null);
  const shown = data.filter((i) => chapter === '' || (chapter === NO_CHAPTER ? i.exercise.chapterId == null : String(i.exercise.chapterId) === chapter));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to={`/student/curricula/${curriculumId}`} className={cn(buttonVariants({ variant: 'ghost' }), '-ms-3 text-sm')}>
        <ArrowLeft className="size-4 rtl:-scale-x-100" /> {t('common:buttons.back')}
      </Link>
      <PageHeader title={t('revision.title')} description={t('revision.subtitle')} />
      {data.length === 0 ? (
        <EmptyState icon={Layers} title={t('revision.empty')} description={t('revision.emptyHint')} />
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-4">
            <div className="w-full sm:w-80">
              <SelectField label={t('common:labels.chapter')} value={chapter}
                onChange={(e) => setParams(e.target.value ? { chapter: e.target.value } : {}, { replace: true })}>
                <option value="">{t('revision.allChapters')}</option>
                {[...chapters].map(([id, title]) => <option key={id} value={id}>{title}</option>)}
                {hasUntagged && <option value={NO_CHAPTER}>{t('revision.noChapter')}</option>}
              </SelectField>
            </div>
            <p className="pb-2 text-sm text-slate-500">{countLabel('exercises', shown.length)}</p>
          </div>
          <ul className="space-y-4">
            {shown.map((i) => (
              <ExamExerciseCard key={i.exercise.id} exercise={i.exercise} locked={i.exercise.hasSolution && i.exercise.solution == null}
                header={<Link to={`/student/exams/${i.examId}`} className="link mb-2 block text-xs font-semibold"><bdi>{i.examTitle}</bdi></Link>} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
