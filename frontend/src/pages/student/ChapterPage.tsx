import { Link, useParams, useSearchParams } from 'react-router-dom';
import { BookOpen, FileText, GraduationCap, Lightbulb, Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useChapterView } from '@/hooks/queries';
import { httpStatus } from '@/services/api';
import { useAuth } from '@/auth/AuthContext';
import { CoursesView } from '@/components/CurriculumOutlineView';
import { AssessmentCards, SeriesCards, TipCards } from '@/components/ChapterItems';
import { ExamList } from '@/components/ExamList';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageSpinner } from '@/components/ui/Spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const TABS = ['cours', 'quiz', 'series', 'astuces', 'examens'] as const;
type Tab = (typeof TABS)[number];

/** A chapter for students: its courses and lessons, then its quizzes and exercises, series, tips and exam papers. */
export function ChapterPage() {
  const id = Number(useParams().chapterId);
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.includes(params.get('tab') as Tab) ? (params.get('tab') as Tab) : 'cours';
  const { data, isLoading, error, refetch } = useChapterView(id);
  const { hasRole } = useAuth();
  const { t } = useTranslation(['student', 'common']);

  if (isLoading) return <PageSpinner />;
  if (error || !data) {
    return httpStatus(error) === 403
      ? <ErrorState error={error} title={t('learn.notApproved')} />
      : <ErrorState error={error} onRetry={() => refetch()} />;
  }
  const c = data.chapter;
  const assessments = data.quizzes.length + data.exercises.length;
  const lessonCount = data.courses.reduce((n, co) => n + co.lessons.length, 0);

  return (
    <article className="mx-auto max-w-6xl space-y-8">
      <header className="ink-band overflow-hidden rounded-[22px] p-6 text-ink-950 sm:p-8">
        <nav className="text-sm text-slate-600" aria-label={t('lesson.breadcrumb')}>
          <Link to={`/student/curricula/${c.curriculumId}`} className="font-medium text-brand-700 hover:text-ink-950"><bdi>{c.curriculumTitle}</bdi></Link>
          <span className="mx-2" aria-hidden>/</span>{t('common:outline.semester', { number: c.semesterNumber })}
          <span className="mx-2" aria-hidden>/</span><bdi>{c.moduleTitle}</bdi>
        </nav>
        <h1 dir="auto" className="mt-4 text-3xl leading-tight font-extrabold tracking-tight text-ink-950 sm:text-[2.5rem] rtl:text-right">{c.chapterTitle}</h1>
        {data.description && <p dir="auto" className="mt-3 max-w-3xl text-lg leading-relaxed text-slate-600 rtl:text-right">{data.description}</p>}
      </header>

      <Tabs value={tab} onValueChange={(v) => setParams(v === 'cours' ? {} : { tab: v }, { replace: true })}>
        <TabsList className="mb-6 flex-wrap">
          <TabsTrigger value="cours"><BookOpen /> {t('chapter.tabCourses')} ({lessonCount})</TabsTrigger>
          <TabsTrigger value="quiz"><Timer /> {t('chapter.tabQuizzes')} ({assessments})</TabsTrigger>
          <TabsTrigger value="series"><FileText /> {t('chapter.tabSeries')} ({data.series.length})</TabsTrigger>
          <TabsTrigger value="astuces"><Lightbulb /> {t('chapter.tabTips')} ({data.tips.length})</TabsTrigger>
          {data.exams.length > 0 && <TabsTrigger value="examens"><GraduationCap /> {t('chapter.tabExams')} ({data.exams.length})</TabsTrigger>}
        </TabsList>

        <TabsContent value="cours">
          <CoursesView courses={data.courses} lessonLink={(lessonId) => `/student/lessons/${lessonId}`} />
        </TabsContent>
        <TabsContent value="quiz">
          {assessments > 0 ? (
            <>
              <p className="mb-4 text-sm text-slate-600">{t('chapter.quizzesHint')}</p>
              <AssessmentCards quizzes={data.quizzes} exercises={data.exercises} />
            </>
          ) : <EmptyState title={t('chapter.noQuizzes')} />}
        </TabsContent>
        <TabsContent value="series">
          {data.series.length > 0 ? <SeriesCards series={data.series} /> : <EmptyState title={t('chapter.noSeries')} />}
        </TabsContent>
        <TabsContent value="astuces">
          {data.tips.length > 0 ? <TipCards tips={data.tips} /> : <EmptyState title={t('chapter.noTips')} />}
        </TabsContent>
        {data.exams.length > 0 && (
          <TabsContent value="examens">
            <p className="mb-4 text-sm text-slate-600">{t('lesson.examsHint')}</p>
            <ExamList exams={data.exams} canOpen={hasRole('STUDENT')} />
          </TabsContent>
        )}
      </Tabs>
    </article>
  );
}
