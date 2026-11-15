import { Link } from 'react-router-dom';
import { BookOpen, ClipboardList, FileSearch, GraduationCap, Hourglass, UserCheck, UserX, Users } from 'lucide-react';
import { useAdminStats } from '@/hooks/queries';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

export function AdminDashboardPage() {
  const { t } = useTranslation(['admin', 'common']);
  const { data, isLoading, error, refetch } = useAdminStats();
  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const breakdown = [
    { label: t('dashboard.active'), value: data.activeEnrollments, color: 'bg-brand-500' },
    { label: t('dashboard.pending'), value: data.pendingEnrollments, color: 'bg-amber-400' },
    { label: t('dashboard.completed'), value: data.completedEnrollments, color: 'bg-emerald-500' },
  ];
  const total = Math.max(1, data.totalEnrollments);
  const maxTop = Math.max(1, ...data.topCurricula.map((c) => c.enrollments));
  const todo = [
    data.pendingReviews > 0 && { to: '/admin/reviews', icon: FileSearch, tone: 'border-violet-200 bg-violet-50/50 hover:bg-violet-50 text-violet-600', title: t('dashboard.toReview', { count: data.pendingReviews }), sub: t('dashboard.toReviewSub') },
    data.pendingEnrollments > 0 && { to: '/admin/enrollments?status=PENDING', icon: Hourglass, tone: 'border-amber-200 bg-amber-50/50 hover:bg-amber-50 text-amber-600', title: t('dashboard.enrollmentsToApprove', { count: data.pendingEnrollments }), sub: t('dashboard.enrollmentsSub') },
    data.unassignedLessons > 0 && { to: '/admin/curricula', icon: UserX, tone: 'border-red-200 bg-red-50/50 hover:bg-red-50 text-red-600', title: t('dashboard.unassigned', { count: data.unassignedLessons }), sub: t('dashboard.unassignedSub') },
    data.pendingRoleRequests > 0 && { to: '/admin/users?tab=requests', icon: UserCheck, tone: 'border-sky-200 bg-sky-50/50 hover:bg-sky-50 text-sky-600', title: t('dashboard.roleRequests', { count: data.pendingRoleRequests }), sub: t('dashboard.roleRequestsSub') },
  ].filter(Boolean) as { to: string; icon: typeof Hourglass; tone: string; title: string; sub: string }[];

  return (
    <div className="space-y-10">
      <PageHeader title={t('dashboard.title')} description={t('dashboard.subtitle')} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={GraduationCap} label={t('dashboard.students')} value={data.totalStudents} accent="blue" />
        <StatCard icon={Users} label={t('dashboard.teachers')} value={data.totalTeachers} hint={t('dashboard.admins', { count: data.totalAdmins })} accent="violet" />
        <StatCard icon={BookOpen} label={t('dashboard.curricula')} value={data.totalCurricula} hint={t('dashboard.curriculaHint', { published: data.publishedCurricula, lessons: data.totalLessons })} accent="green" />
        <StatCard icon={ClipboardList} label={t('dashboard.enrollments')} value={data.totalEnrollments} accent="amber" />
      </div>

      {todo.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {todo.map((item) => (
            <Link key={item.to} to={item.to} className={cn(cardClasses, 'flex items-center gap-4 p-5', item.tone)}>
              <item.icon className="size-6" />
              <div><p className="font-semibold text-slate-900">{item.title}</p><p className="text-sm text-slate-600">{item.sub}</p></div>
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-8 xl:grid-cols-2">
        <section className={cn(cardClasses, 'p-6')}>
          <h2 className="font-bold">{t('dashboard.byStatus')}</h2>
          <div className="mt-5 flex h-4 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={t('dashboard.byStatusAria')}>
            {breakdown.map((s) => <div key={s.label} className={s.color} style={{ width: `${(s.value * 100) / total}%` }} />)}
          </div>
          <ul className="mt-5 grid grid-cols-3 gap-3 text-sm">
            {breakdown.map((s) => (
              <li key={s.label} className="flex items-center gap-2">
                <span className={`size-3 rounded-full ${s.color}`} aria-hidden />
                <span className="text-slate-600">{s.label}</span>
                <span className="ms-auto font-semibold">{s.value}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className={cn(cardClasses, 'p-6')}>
          <h2 className="font-bold">{t('dashboard.top')}</h2>
          {data.topCurricula.length === 0 ? <p className="mt-4 text-sm text-slate-500">{t('dashboard.noEnrollments')}</p> : (
            <ul className="mt-5 space-y-4">
              {data.topCurricula.map((c) => (
                <li key={c.curriculumId}>
                  <div className="flex justify-between text-sm"><span className="truncate font-medium">{c.title}</span><span className="font-semibold">{c.enrollments}</span></div>
                  <div className="mt-1.5 h-2 rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-gradient-to-r from-brand-500 to-violet-500" style={{ width: `${(c.enrollments * 100) / maxTop}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
