import { Link } from 'react-router-dom';
import { Compass, HeartHandshake, Target } from 'lucide-react';
import { useTeachers } from '@/hooks/queries';
import { Card, cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import { Trans } from 'react-i18next';

const VALUES = [
  { icon: Target, key: 'mission' },
  { icon: Compass, key: 'method' },
  { icon: HeartHandshake, key: 'commitment' },
] as const;

export function AboutPage() {
  const { data: teachers = [] } = useTeachers();
  const { t } = useTranslation(['public', 'common']);
  return (
    <div>
      <section className="gradient-hero">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6">
          <h1 className="text-4xl font-extrabold tracking-tight text-ink-950 sm:text-5xl">{t('about.title')}</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600">{t('about.intro')}</p>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:px-6 md:grid-cols-3">
        {VALUES.map((v) => (
          <Card key={v.key} className="p-7">
            <v.icon className="size-7 text-brand-600" aria-hidden />
            <h2 className="mt-4 text-xl font-bold">{t(`about.values.${v.key}.title`)}</h2>
            <p className="mt-2 text-slate-600">{t(`about.values.${v.key}.text`)}</p>
          </Card>
        ))}
      </section>
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <h2 className="text-2xl font-bold">{t('about.team')}</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {teachers.map((teacher) => (
            <li key={teacher.id} className={cn(cardClasses, 'flex gap-4 p-5')}>
              <div className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-100 font-bold text-brand-700">{teacher.fullName.charAt(0)}</div>
              <div>
                <p className="font-semibold">{teacher.fullName}</p>
                <p className="text-sm text-slate-600" dir="auto">{teacher.bio ?? t('about.defaultBio')}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-slate-600">
          <Trans t={t} i18nKey="about.teachWithUs" components={{ link: <Link to="/contact" className="link" /> }} />
        </p>
      </section>
    </div>
  );
}
