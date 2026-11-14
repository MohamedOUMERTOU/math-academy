import { LevelGrid } from '@/components/LevelGrid';

export function LevelsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <p className="text-sm font-semibold tracking-wider text-brand-600 uppercase">Système éducatif marocain</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Niveaux et filières</h1>
      <p className="mt-2 mb-10 max-w-2xl text-slate-600">
        Choisissez votre niveau puis votre filière pour trouver le programme de mathématiques correspondant : cours, exercices,
        quiz et examens nationaux corrigés.
      </p>
      <LevelGrid />
    </div>
  );
}
