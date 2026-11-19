import { Link } from 'react-router-dom';
import { ArrowRight, BookOpenCheck, Brain, ChartLine, FileText, Play } from 'lucide-react';
import { useFeaturedCurricula, usePublicStats, useTeachers } from '@/hooks/queries';
import { CurriculumCard } from '@/components/CurriculumCard';
import { LevelGrid } from '@/components/LevelGrid';
import { PageSpinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAuth } from '@/auth/AuthContext';
import { Button, buttonVariants } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

const BENEFITS = [
  { icon: Brain, key: 'understand' },
  { icon: BookOpenCheck, key: 'exercises' },
  { icon: FileText, key: 'exams' },
  { icon: ChartLine, key: 'progress' },
] as const;

const STEPS = ['choose', 'enroll', 'learn'] as const;

/** Section heading: small indigo eyebrow + display title. */
function SectionTitle({ eyebrow, title, center }: { eyebrow?: string; title: string; center?: boolean }) {
  return (
    <div className={cn(center && 'mx-auto max-w-2xl text-center')}>
      {eyebrow && <p className="text-sm font-bold tracking-wider text-brand-700 uppercase">{eyebrow}</p>}
      <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-950 sm:text-4xl">{title}</h2>
    </div>
  );
}

export function HomePage() {
  const { register } = useAuth();
  const featured = useFeaturedCurricula();
  const stats = usePublicStats();
  const teachers = useTeachers();
  const { t } = useTranslation(['public', 'common']);

  return (
    <>
      {/* Accroche */}
      <section className="ink-band relative overflow-hidden text-ink-950">
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 pt-16 pb-24 sm:px-6 lg:grid-cols-2 lg:pt-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white px-3 py-1.5 text-sm text-slate-700">
              <span aria-hidden className="size-2 rounded-full bg-amber-500" /> {t('home.badge')}
            </span>
            <h1 className="mt-6 text-[2.5rem] leading-[1.04] font-extrabold tracking-tight text-ink-950 sm:text-6xl">
              {t('home.titleStart')}<span className="text-brand-600">{t('home.titleHighlight')}</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">{t('home.intro')}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/niveaux" className={buttonVariants({ size: 'lg' })}>
                {t('home.chooseLevel')} <ArrowRight className="size-4 rtl:-scale-x-100" />
              </Link>
              <Button onClick={register} variant="outline" size="lg" className="border-brand-200 bg-white text-ink-950 hover:border-brand-300 hover:bg-brand-50">
                {t('home.createAccount')}
              </Button>
            </div>
            {stats.data && (
              <dl className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-brand-200 pt-6">
                {[
                  { label: t('home.statStudents'), value: stats.data.students },
                  { label: t('home.statCurricula'), value: stats.data.curricula },
                  { label: t('home.statTeachers'), value: stats.data.teachers },
                ].map((s) => (
                  <div key={s.label}>
                    <dt className="text-sm text-slate-600">{s.label}</dt>
                    <dd className="font-display text-3xl font-extrabold text-ink-950">{s.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          {/* A lesson as students see it: the board, the player bar, the mastery ring */}
          <div className="relative hidden pb-10 lg:block" aria-hidden>
            <div className="overflow-hidden rounded-[20px] bg-white text-slate-900 shadow-[0_40px_80px_-24px_rgba(11,21,51,0.28)]">
              <div className="relative aspect-video bg-ink-900">
                <svg className="absolute inset-0 h-full w-full" viewBox="0 0 480 270" preserveAspectRatio="xMidYMid slice">
                  <path d="M40 230H450M240 20V250" stroke="#2b3b78" strokeWidth="1.5" />
                  <path d="M90 40Q240 380 390 40" fill="none" stroke="#818cf8" strokeWidth="3.5" strokeLinecap="round" />
                  <circle cx="240" cy="210" r="7" fill="#f59e0b" />
                </svg>
                <p dir="ltr" className="absolute start-6 top-5 font-formula text-2xl text-white">f(x) = a(x − α)² + β</p>
                <span className="absolute start-1/2 top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-brand-600 rtl:translate-x-1/2">
                  <Play className="size-7 fill-current" />
                </span>
                <span className="absolute inset-x-0 bottom-0 h-1 bg-white/20"><span className="block h-full w-[38%] bg-amber-500" /></span>
              </div>
              <div className="flex items-center justify-between gap-3 px-5 py-4">
                <p className="font-display font-bold">{t('home.demoLesson')}</p>
                <p className="text-sm text-slate-600">{t('home.demoProgress')}</p>
              </div>
            </div>
            <div className="absolute -start-4 bottom-0 flex items-center gap-3 rounded-2xl bg-white p-4 text-slate-900 shadow-[0_20px_40px_-12px_rgba(11,21,51,0.25)]">
              <svg width="44" height="44" viewBox="0 0 44 44">
                <circle cx="22" cy="22" r="18" fill="none" stroke="#eef0ff" strokeWidth="6" />
                <circle cx="22" cy="22" r="18" fill="none" stroke="#f59e0b" strokeWidth="6" strokeLinecap="round" strokeDasharray="79 34" transform="rotate(-90 22 22)" />
              </svg>
              <div><p className="text-sm font-bold">{t('home.demoExam')}</p><p className="text-sm text-slate-600">{t('home.demoExamHint')}</p></div>
            </div>
          </div>
        </div>
      </section>

      {/* Niveaux */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <SectionTitle eyebrow={t('home.levelsEyebrow')} title={t('home.levelsTitle')} />
          <Link to="/niveaux" className="link">{t('home.allLevels')}</Link>
        </div>
        <LevelGrid />
      </section>

      {/* Comment ça marche */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <SectionTitle title={t('home.stepsTitle')} />
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {STEPS.map((key, i) => (
            <li key={key} className="rounded-2xl bg-paper p-7">
              <span className="font-display text-5xl leading-none font-extrabold text-brand-200">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="mt-4 text-xl font-bold">{t(`home.steps.${key}.title`)}</h3>
              <p className="mt-2 leading-relaxed text-slate-600">{t(`home.steps.${key}.text`)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Programmes à la une */}
      <section className="bg-paper py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <SectionTitle eyebrow={t('home.featuredEyebrow')} title={t('home.featuredTitle')} />
            <Link to="/curricula" className="link">{t('home.allCurricula')}</Link>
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
        <SectionTitle eyebrow={t('home.whyEyebrow')} title={t('home.whyTitle')} center />
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b) => (
            <div key={b.key} className="rounded-2xl border border-slate-200 p-6">
              <div className="inline-grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-700"><b.icon className="size-5" aria-hidden /></div>
              <h3 className="mt-4 text-lg font-bold">{t(`home.benefits.${b.key}.title`)}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{t(`home.benefits.${b.key}.text`)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Enseignants */}
      <section className="bg-paper py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle eyebrow={t('home.teamEyebrow')} title={t('home.teamTitle')} center />
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {teachers.data?.length === 0 && <p className="col-span-full text-center text-slate-600">{t('home.teamEmpty')}</p>}
            {teachers.data?.map((teacher) => (
              <div key={teacher.id} className={cn(cardClasses, 'flex gap-4 p-6')}>
                <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-ink-950 font-display text-xl font-extrabold text-white">
                  {teacher.fullName.split(' ').map((w) => w.charAt(0)).slice(0, 2).join('')}
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold"><bdi>{teacher.fullName}</bdi></h3>
                  <p className="text-sm font-medium text-brand-700">{t('home.lessonsTaught', { count: teacher.assignedLessons })}</p>
                  {teacher.bio && <p className="mt-2 text-sm text-slate-600" dir="auto">{teacher.bio}</p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Appel à l'action */}
      <section className="px-4 py-20 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 rounded-3xl bg-brand-50 px-8 py-12 sm:px-12">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-extrabold tracking-tight text-ink-950">{t('home.ctaTitle')}</h2>
            <p className="mt-2 text-lg text-brand-800">{t('home.ctaText')}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button onClick={register} size="lg">{t('home.ctaAccount')}</Button>
            <Link to="/niveaux" className={buttonVariants({ variant: 'outline', size: 'lg' })}>{t('home.ctaLevels')}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
