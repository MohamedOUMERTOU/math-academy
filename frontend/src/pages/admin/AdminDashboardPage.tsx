import { Link } from 'react-router-dom';
import { BookOpen, ClipboardList, FileSearch, GraduationCap, Hourglass, UserCheck, UserX, Users } from 'lucide-react';
import { useAdminStats } from '@/hooks/queries';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function AdminDashboardPage() {
  const { data, isLoading, error, refetch } = useAdminStats();
  if (isLoading) return <PageSpinner />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const breakdown = [
    { label: 'Actives', value: data.activeEnrollments, color: 'bg-brand-500' },
    { label: 'En attente', value: data.pendingEnrollments, color: 'bg-amber-400' },
    { label: 'Terminées', value: data.completedEnrollments, color: 'bg-emerald-500' },
  ];
  const total = Math.max(1, data.totalEnrollments);
  const maxTop = Math.max(1, ...data.topCurricula.map((c) => c.enrollments));
  const todo = [
    data.pendingReviews > 0 && { to: '/admin/reviews', icon: FileSearch, tone: 'border-violet-200 bg-violet-50/50 hover:bg-violet-50 text-violet-600', title: `${data.pendingReviews} élément(s) à valider`, sub: 'Contenus, exercices, quiz et examens →' },
    data.pendingEnrollments > 0 && { to: '/admin/enrollments?status=PENDING', icon: Hourglass, tone: 'border-amber-200 bg-amber-50/50 hover:bg-amber-50 text-amber-600', title: `${data.pendingEnrollments} inscription(s) à valider`, sub: 'Examiner les demandes des élèves →' },
    data.unassignedLessons > 0 && { to: '/admin/curricula', icon: UserX, tone: 'border-red-200 bg-red-50/50 hover:bg-red-50 text-red-600', title: `${data.unassignedLessons} leçon(s) sans enseignant`, sub: 'Attribuez-les dans l’éditeur de programme →' },
    data.pendingRoleRequests > 0 && { to: '/admin/users?tab=requests', icon: UserCheck, tone: 'border-sky-200 bg-sky-50/50 hover:bg-sky-50 text-sky-600', title: `${data.pendingRoleRequests} demande(s) de rôle`, sub: 'Valider enseignants et administrateurs →' },
  ].filter(Boolean) as { to: string; icon: typeof Hourglass; tone: string; title: string; sub: string }[];

  return (
    <div className="space-y-10">
      <PageHeader title="Vue d’ensemble" description="Les chiffres clés et ce qui demande votre attention." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={GraduationCap} label="Élèves" value={data.totalStudents} accent="blue" />
        <StatCard icon={Users} label="Enseignants" value={data.totalTeachers} hint={`${data.totalAdmins} administrateur(s)`} accent="violet" />
        <StatCard icon={BookOpen} label="Programmes" value={data.totalCurricula} hint={`${data.publishedCurricula} publié(s) · ${data.totalLessons} leçons`} accent="green" />
        <StatCard icon={ClipboardList} label="Inscriptions" value={data.totalEnrollments} accent="amber" />
      </div>

      {todo.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {todo.map((t) => (
            <Link key={t.to} to={t.to} className={`card flex items-center gap-4 p-5 ${t.tone}`}>
              <t.icon className="size-6" />
              <div><p className="font-semibold text-slate-900">{t.title}</p><p className="text-sm text-slate-600">{t.sub}</p></div>
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-8 xl:grid-cols-2">
        <section className={cn(cardClasses, 'p-6')}>
          <h2 className="font-bold">Inscriptions par statut</h2>
          <div className="mt-5 flex h-4 overflow-hidden rounded-full bg-slate-100" role="img" aria-label="Répartition des inscriptions par statut">
            {breakdown.map((s) => <div key={s.label} className={s.color} style={{ width: `${(s.value * 100) / total}%` }} />)}
          </div>
          <ul className="mt-5 grid grid-cols-3 gap-3 text-sm">
            {breakdown.map((s) => (
              <li key={s.label} className="flex items-center gap-2">
                <span className={`size-3 rounded-full ${s.color}`} aria-hidden />
                <span className="text-slate-600">{s.label}</span>
                <span className="ml-auto font-semibold">{s.value}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className={cn(cardClasses, 'p-6')}>
          <h2 className="font-bold">Programmes les plus suivis</h2>
          {data.topCurricula.length === 0 ? <p className="mt-4 text-sm text-slate-500">Aucune inscription pour le moment.</p> : (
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
