import { Sigma } from 'lucide-react';
import { cn } from '@/utils/cn';

const GRADIENTS = [
  'from-brand-500 to-violet-500',
  'from-violet-500 to-fuchsia-500',
  'from-sky-500 to-brand-600',
  'from-indigo-500 to-brand-500',
];

/** Curriculum image, or a generated gradient with a math glyph when no thumbnail was uploaded. */
export function CurriculumThumbnail({ url, title, id, className }: { url: string | null; title: string; id: number; className?: string }) {
  if (url) {
    return <img src={url} alt="" loading="lazy" className={cn('h-full w-full object-cover', className)} />;
  }
  const glyphs = ['∫', 'π', '√x', 'Σ', 'f(x)', '∞', 'Δ', 'θ'];
  return (
    <div
      className={cn('relative flex h-full w-full items-center justify-center bg-gradient-to-br text-white', GRADIENTS[id % GRADIENTS.length], className)}
      role="img"
      aria-label={title}
    >
      <div className="math-grid absolute inset-0 opacity-40 mix-blend-overlay" aria-hidden />
      <span dir="ltr" className="relative font-serif text-5xl font-bold opacity-90 drop-shadow-sm">{glyphs[id % glyphs.length]}</span>
      <Sigma className="absolute end-3 bottom-3 size-5 opacity-40" aria-hidden />
    </div>
  );
}
