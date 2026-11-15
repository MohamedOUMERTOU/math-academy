import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, BookOpen, FileText, Hourglass, Layers, ListTree, Users } from 'lucide-react';
import { useMyEnrollments, usePublicCurriculum, usePublicExams } from '@/hooks/queries';
import { learningApi } from '@/services/learningApi';
import { errorMessage } from '@/services/api';
import { useAuth } from '@/auth/AuthContext';
import { CurriculumThumbnail } from '@/components/CurriculumThumbnail';
import { CurriculumOutlineView } from '@/components/CurriculumOutlineView';
import { ExamList } from '@/components/ExamList';
import { EnrollmentStatusBadge } from '@/components/StatusBadges';
import { Markdown } from '@/components/Markdown';
import { Badge } from '@/components/ui/badge';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { useToast } from '@/components/ui/Toast';
import { formatPrice, levelLabel, countLabel, streamLabel } from '@/utils/format';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTranslation } from 'react-i18next';

export function CurriculumDetailsPage() {
  const id = Number(useParams().curriculumId);
  const { data, isLoading, error, refetch } = usePublicCurriculum(id);
  const exams = usePublicExams(id);
  const [tab, setTab] = useState<'programme' | 'examens'>('programme');
  const { authenticated, roles, login } = useAuth();
  const isStudent = roles.includes('STUDENT');
  const enrollments = useMyEnrollments(authenticated && isStudent);
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t } = useTranslation(['public', 'common']);

  const current = enrollments.data?.content.find((e) => e.curriculumId === id && ['PENDING', 'ACTIVE', 'COMPLETED'].includes(e.status));
  const canOpenExams = current?.status === 'ACTIVE' || current?.status === 'COMPLETED' || roles.includes('ADMIN');
  const enroll = useMutation({
    mutationFn: () => learningApi.enroll(id),
    onSuccess: () => {
      toast.success(t('curriculum.requestSent'));
      void queryClient.invalidateQueries({ queryKey: ['student'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState error={error} onRetry={() => refetch()} /></div>;
  const c = data.curriculum;

  let action;
  if (!authenticated) {
    action = <Button className="w-full py-3" onClick={() => login(`/curricula/${id}`)}>{t('curriculum.loginToEnroll')}</Button>;
  } else if (!isStudent) {
    action = <p className="text-sm text-slate-500">{t('curriculum.studentsOnly')}</p>;
  } else if (current?.status === 'PENDING') {
    action = (
      <div className="space-y-2 text-sm">
        <EnrollmentStatusBadge status="PENDING" />
        <p className="flex items-start gap-2 text-slate-600"><Hourglass className="mt-0.5 size-4 shrink-0 text-amber-500" /> {t('curriculum.pending')}</p>
      </div>
    );
  } else if (current) {
    action = (
      <Button className="w-full py-3" onClick={() => navigate(`/student/curricula/${id}`)}>
        {t('common:buttons.continue')} <ArrowRight className="size-4 rtl:-scale-x-100" />
      </Button>
    );
  } else {
    action = (
      <Button className="w-full py-3" disabled={enroll.isPending} onClick={() => enroll.mutate()}>
        {enroll.isPending ? t('common:buttons.sending') : t('curriculum.enroll')}
      </Button>
    );
  }

  const examCount = exams.data?.length ?? 0;
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <Link to={`/curricula?level=${c.level}${c.stream ? `&stream=${c.stream}` : ''}`} className="link text-sm">
        <span className="inline-block rtl:-scale-x-100">←</span> {levelLabel(c.level)}{c.stream ? ` · ${streamLabel(c.stream)}` : ''}
      </Link>
      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div>
          <div className="mb-3 flex flex-wrap gap-2">
            <Badge variant="violet">{levelLabel(c.level)}</Badge>
            {c.stream && <Badge variant="blue">{streamLabel(c.stream)}</Badge>}
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl"><bdi>{c.title}</bdi></h1>
          <div className="mt-4"><Markdown>{data.description}</Markdown></div>
          <div className="mt-6 flex flex-wrap gap-6 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5"><Layers className="size-4" /> {countLabel('categories', c.categoryCount)} · {countLabel('chapters', c.chapterCount)}</span>
            <span className="inline-flex items-center gap-1.5"><BookOpen className="size-4" /> {countLabel('lessons', c.lessonCount)}</span>
            <span className="inline-flex items-center gap-1.5"><Users className="size-4" /> {countLabel('students', data.enrolledStudents)}</span>
          </div>

          <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="mt-10">
            <TabsList className="mb-6">
              <TabsTrigger value="programme"><ListTree /> {t('curriculum.tabProgramme')}</TabsTrigger>
              <TabsTrigger value="examens"><FileText /> {t('curriculum.tabExams')}{examCount ? ` (${examCount})` : ''}</TabsTrigger>
            </TabsList>
            <TabsContent value="programme"><CurriculumOutlineView categories={data.categories} /></TabsContent>
            <TabsContent value="examens">
              {exams.isLoading ? <PageSpinner /> : (
                <ExamList exams={exams.data ?? []} canOpen={canOpenExams}
                  lockedHint={t('curriculum.examsLocked')} />
              )}
            </TabsContent>
          </Tabs>
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card className="overflow-hidden">
            <div className="aspect-[16/9]"><CurriculumThumbnail url={c.thumbnailUrl} title={c.title} id={c.id} /></div>
            <div className="space-y-4 p-6">
              <p className="font-display text-3xl font-bold">{formatPrice(c.price)}</p>
              {action}
              <p className="text-xs text-slate-500">{t('curriculum.approvalNote')}</p>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
