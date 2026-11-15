import { Link } from 'react-router-dom';
import { ArrowRight, Award, BookOpenCheck, Brain, ChartLine, FileText, Quote, Sparkles, Users } from 'lucide-react';
import { useFeaturedCurricula, usePublicStats, useTeachers } from '@/hooks/queries';
import { CurriculumCard } from '@/components/CurriculumCard';
import { LevelGrid } from '@/components/LevelGrid';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAuth } from '@/auth/AuthContext';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

const BENEFITS = [
  { icon: Brain, key: 'understand' },
  { icon: BookOpenCheck, key: 'exercises' },
  { icon: FileText, key: 'exams' },
  { icon: ChartLine, key: 'progress' },
] as const;

const TESTIMONIALS = ['salma', 'karim', 'ines'] as const;

export function HomePage() {
  const { register } = useAuth();
  const featured = useFeaturedCurricula();
  const stats = usePublicStats();
  const teachers = useTeachers();
  const { t } = useTranslation(['public', 'common']);

  return (
    <>
      {/* Accroche */}
      <section className="gradient-hero relative overflow-hidden">
        <div className="math-grid absolute inset-0 opacity-60" aria-hidden />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/70 px-3 py-1 text-xs font-semibold text-brand-700">
              <Sparkles className="size-3.5" aria-hidden /> {t('home.badge')}
            </span>
            <h1 className="mt-6 text-4xl leading-tight font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              {t('home.titleStart')}<span className="bg-gradient-to-r from-brand-600 to-violet-600 bg-clip-text text-transparent">{t('home.titleHighlight')}</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-slate-600">{t('home.intro')}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/niveaux" className={cn(buttonVariants(), 'px-6 py-3 text-base')}>
                {t('home.chooseLevel')} <ArrowRight className="size-4 rtl:-scale-x-100" />
              </Link>
              <Button onClick={register} variant="outline" className="px-6 py-3 text-base">{t('home.createAccount')}</Button>
            </div>
            {stats.data && (
              <dl className="mt-10 grid max-w-md grid-cols-3 gap-6">
                {[
                  { label: t('home.statStudents'), value: stats.data.students },
                  { label: t('home.statCurricula'), value: stats.data.curricula },
                  { label: t('home.statTeachers'), value: stats.data.teachers },
                ].map((s) => (
                  <div key={s.label}>
                    <dt className="text-sm text-slate-500">{s.label}</dt>
                    <dd className="font-display text-3xl font-extrabold text-slate-900">{s.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          <div className="relative hidden lg:block" aria-hidden>
            <Card className="relative mx-auto max-w-md rotate-1 p-8">
              <p className="text-sm font-semibold text-violet-600">{t('home.demoLesson')}</p>
              <p className="mt-4 font-serif text-3xl text-slate-800" dir="ltr">f′(x) = lim<sub className="text-base">h→0</sub> <span className="inline-block align-middle text-2xl">(f(x+h) − f(x)) / h</span></p>
              <div className="mt-6 h-2 rounded-full bg-slate-100"><div className="h-2 w-2/3 rounded-full bg-gradient-to-r from-brand-500 to-violet-500" /></div>
              <p className="mt-2 text-xs text-slate-500">{t('home.demoProgress')}</p>
            </Card>
            <Card className="absolute -bottom-8 -start-2 flex items-center gap-3 p-4">
              <Award className="size-8 text-amber-500" />
              <div><p className="text-sm font-semibold">{t('home.demoExam')}</p><p className="text-xs text-slate-500">{t('home.demoExamHint')}</p></div>
            </Card>
          </div>
        </div>
      </section>

      {/* Niveaux */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="mb-10 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold tracking-wider text-brand-600 uppercase">{t('home.levelsEyebrow')}</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">{t('home.levelsTitle')}</h2>
          </div>
          <Link to="/niveaux" className="link hidden sm:inline">{t('home.allLevels')}</Link>
        </div>
        <LevelGrid />
      </section>

      {/* Programmes à la une */}
      <section className="bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-10 flex items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold tracking-wider text-brand-600 uppercase">{t('home.featuredEyebrow')}</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight">{t('home.featuredTitle')}</h2>
            </div>
            <Link to="/curricula" className="link hidden sm:inline">{t('home.allCurricula')}</Link>
          </div>
          {featured.isLoading && <PageSpinner />}
          {featured.error && <ErrorState error={featured.error} onRetry={() => featured.refetch()} />}
          {featured.data && featured.data.length === 0 && <EmptyState title={t('home.featuredEmpty')} description={t('home.featuredEmptyHint')} />}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.data?.map((c) => <CurriculumCard key={c.id} curriculum={c} />)}
          </div>
        </div>
      </section>

      {/* Atouts */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold tracking-wider text-brand-600 uppercase">{t('home.whyEyebrow')}</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">{t('home.whyTitle')}</h2>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b) => (
            <Card key={b.key} className="p-6">
              <div className="mb-4 inline-flex rounded-xl bg-gradient-to-br from-brand-50 to-violet-50 p-3 text-brand-600"><b.icon className="size-6" aria-hidden /></div>
              <h3 className="font-semibold">{t(`home.benefits.${b.key}.title`)}</h3>
              <p className="mt-2 text-sm text-slate-600">{t(`home.benefits.${b.key}.text`)}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Enseignants */}
      <section className="bg-gradient-to-b from-white to-brand-50/50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold tracking-wider text-brand-600 uppercase">{t('home.teamEyebrow')}</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">{t('home.teamTitle')}</h2>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {teachers.data?.length === 0 && <p className="col-span-full text-center text-slate-500">{t('home.teamEmpty')}</p>}
            {teachers.data?.map((teacher) => (
              <Card key={teacher.id} className="p-6 text-center">
                <div className="mx-auto grid size-16 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-violet-500 text-2xl font-bold text-white">
                  {teacher.fullName.charAt(0)}
                </div>
                <h3 className="mt-4 font-semibold">{teacher.fullName}</h3>
                <p className="text-sm text-brand-600">{t('home.lessonsTaught', { count: teacher.assignedLessons })}</p>
                {teacher.bio && <p className="mt-3 text-sm text-slate-600" dir="auto">{teacher.bio}</p>}
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Témoignages */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <h2 className="text-center text-3xl font-bold tracking-tight">{t('home.testimonialsTitle')}</h2>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {TESTIMONIALS.map((key) => (
            <figure key={key} className={cn(cardClasses, 'p-6')}>
              <Quote className="size-6 text-violet-400" aria-hidden />
              <blockquote className="mt-3 text-slate-700">{t(`home.testimonials.${key}.text`)}</blockquote>
              <figcaption className="mt-4 text-sm font-semibold text-slate-900">{t(`home.testimonials.${key}.name`)}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Appel à l'action */}
      <section className="px-4 pb-20 sm:px-6">
        <div className="mx-auto max-w-5xl overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 via-brand-600 to-violet-600 px-8 py-14 text-center text-white shadow-xl shadow-brand-900/20">
          <Users className="mx-auto size-10 opacity-80" aria-hidden />
          <h2 className="mt-4 text-3xl font-bold text-white sm:text-4xl">{t('home.ctaTitle')}</h2>
          <p className="mx-auto mt-3 max-w-xl text-brand-100">{t('home.ctaText')}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button onClick={register} className="bg-white text-brand-700 shadow-none hover:bg-brand-50">{t('home.ctaAccount')}</Button>
            <Link to="/niveaux" className={cn(buttonVariants({ variant: 'outline' }), 'border-white/40 bg-transparent text-white hover:border-white/60 hover:bg-white/10')}>{t('home.ctaLevels')}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
