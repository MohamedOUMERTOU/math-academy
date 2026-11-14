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
import { formatPrice, LEVEL_LABELS, plural, STREAM_LABELS } from '@/utils/format';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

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

  const current = enrollments.data?.content.find((e) => e.curriculumId === id && ['PENDING', 'ACTIVE', 'COMPLETED'].includes(e.status));
  const canOpenExams = current?.status === 'ACTIVE' || current?.status === 'COMPLETED' || roles.includes('ADMIN');
  const enroll = useMutation({
    mutationFn: () => learningApi.enroll(id),
    onSuccess: () => {
      toast.success('Demande envoyée. L’académie va l’examiner rapidement.');
      void queryClient.invalidateQueries({ queryKey: ['student'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (isLoading) return <PageSpinner />;
  if (error || !data) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState error={error} onRetry={() => refetch()} /></div>;
  const c = data.curriculum;

  let action;
  if (!authenticated) {
    action = <Button className="w-full py-3" onClick={() => login(`/curricula/${id}`)}>Se connecter pour s’inscrire</Button>;
  } else if (!isStudent) {
    action = <p className="text-sm text-slate-500">Connectez-vous avec un compte élève pour vous inscrire.</p>;
  } else if (current?.status === 'PENDING') {
    action = (
      <div className="space-y-2 text-sm">
        <EnrollmentStatusBadge status="PENDING" />
        <p className="flex items-start gap-2 text-slate-600"><Hourglass className="mt-0.5 size-4 shrink-0 text-amber-500" /> Votre demande attend la validation de l’académie.</p>
      </div>
    );
  } else if (current) {
    action = (
      <Button className="w-full py-3" onClick={() => navigate(`/student/curricula/${id}`)}>
        Continuer <ArrowRight className="size-4" />
      </Button>
    );
  } else {
    action = (
      <Button className="w-full py-3" disabled={enroll.isPending} onClick={() => enroll.mutate()}>
        {enroll.isPending ? 'Envoi…' : 'Demander mon inscription'}
      </Button>
    );
  }

  const examCount = exams.data?.length ?? 0;
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <Link to={`/curricula?level=${c.level}${c.stream ? `&stream=${c.stream}` : ''}`} className="link text-sm">
        ← {LEVEL_LABELS[c.level]}{c.stream ? ` · ${STREAM_LABELS[c.stream]}` : ''}
      </Link>
      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div>
          <div className="mb-3 flex flex-wrap gap-2">
            <Badge variant="violet">{LEVEL_LABELS[c.level]}</Badge>
            {c.stream && <Badge variant="blue">{STREAM_LABELS[c.stream]}</Badge>}
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{c.title}</h1>
          <div className="mt-4"><Markdown>{data.description}</Markdown></div>
          <div className="mt-6 flex flex-wrap gap-6 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5"><Layers className="size-4" /> {plural(c.categoryCount, 'catégorie')} · {plural(c.chapterCount, 'chapitre')}</span>
            <span className="inline-flex items-center gap-1.5"><BookOpen className="size-4" /> {plural(c.lessonCount, 'leçon')}</span>
            <span className="inline-flex items-center gap-1.5"><Users className="size-4" /> {plural(data.enrolledStudents, 'élève')}</span>
          </div>

          <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="mt-10">
            <TabsList className="mb-6">
              <TabsTrigger value="programme"><ListTree /> Programme</TabsTrigger>
              <TabsTrigger value="examens"><FileText /> Examens nationaux{examCount ? ` (${examCount})` : ''}</TabsTrigger>
            </TabsList>
            <TabsContent value="programme"><CurriculumOutlineView categories={data.categories} /></TabsContent>
            <TabsContent value="examens">
              {exams.isLoading ? <PageSpinner /> : (
                <ExamList exams={exams.data ?? []} canOpen={canOpenExams}
                  lockedHint="Les sujets et corrigés sont réservés aux élèves inscrits à ce programme." />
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
              <p className="text-xs text-slate-500">Chaque inscription est validée par l’académie avant l’ouverture des leçons.</p>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
