import { Link } from 'react-router-dom';
import { Compass, HeartHandshake, Target } from 'lucide-react';
import { useTeachers } from '@/hooks/queries';
import { Card, cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const VALUES = [
  { icon: Target, title: 'Notre mission', text: 'Donner à chaque élève la méthode et la confiance pour réussir en mathématiques, quel que soit son niveau de départ.' },
  { icon: Compass, title: 'Notre méthode', text: 'Des leçons courtes, des exemples concrets, des exercices progressifs et un suivi régulier des enseignants.' },
  { icon: HeartHandshake, title: 'Notre engagement', text: 'Des enseignants validés par l’académie et un suivi transparent pour les élèves et les parents.' },
];

export function AboutPage() {
  const { data: teachers = [] } = useTeachers();
  return (
    <div>
      <section className="gradient-hero">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6">
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">À propos de Math Academy</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600">
            Fondée à Rabat par des professeurs de mathématiques, Math Academy accompagne les élèves du primaire au supérieur avec des
            programmes structurés selon le système marocain et une pédagogie exigeante et bienveillante.
          </p>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:px-6 md:grid-cols-3">
        {VALUES.map((v) => (
          <Card key={v.title} className="p-7">
            <v.icon className="size-7 text-brand-600" aria-hidden />
            <h2 className="mt-4 text-xl font-bold">{v.title}</h2>
            <p className="mt-2 text-slate-600">{v.text}</p>
          </Card>
        ))}
      </section>
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <h2 className="text-2xl font-bold">L’équipe pédagogique</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {teachers.map((t) => (
            <li key={t.id} className={cn(cardClasses, 'flex gap-4 p-5')}>
              <div className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-100 font-bold text-brand-700">{t.fullName.charAt(0)}</div>
              <div>
                <p className="font-semibold">{t.fullName}</p>
                <p className="text-sm text-slate-600">{t.bio ?? 'Professeur de mathématiques'}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-slate-600">
          Vous souhaitez enseigner avec nous ? <Link to="/contact" className="link">Contactez-nous</Link> ou créez un compte et demandez le rôle
          d’enseignant depuis votre profil.
        </p>
      </section>
    </div>
  );
}
