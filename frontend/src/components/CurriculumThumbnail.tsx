import { cn } from '@/utils/cn';

/** Curves drawn on the axes; each curriculum gets one, chosen from its id (no photo to download). */
const CURVES = [
  'M28 112C100 112 120 30 190 40S290 96 360 22',
  'M28 114L80 110L130 102L180 88L230 66L280 40L330 12',
  'M60 16Q190 210 320 16',
  'M28 70C70 20 110 20 150 70S230 120 270 70S330 20 360 40',
  'M28 112C120 112 150 20 230 26S320 70 360 64',
  'M28 112C110 112 140 30 190 30S270 112 350 112',
];
const GLYPHS = ['∫', 'lim', 'Σ', 'f(x)', '√x', 'ℂ', 'Δ', 'π'];

/** Curriculum image, or the « Encre & Axes » cover: navy graph paper, a plotted curve and a glyph. */
export function CurriculumThumbnail({ url, title, id, className }: { url: string | null; title: string; id: number; className?: string }) {
  if (url) {
    return <img src={url} alt="" loading="lazy" className={cn('h-full w-full object-cover', className)} />;
  }
  return (
    <div className={cn('ink-band relative h-full w-full overflow-hidden', className)} role="img" aria-label={title}>
      <svg aria-hidden className="absolute inset-0 h-full w-full" viewBox="0 0 360 140" preserveAspectRatio="none">
        <path d="M0 118H360M28 0V140" stroke="#2b3b78" strokeWidth="1.5" fill="none" />
        <path d={CURVES[id % CURVES.length]} fill="none" stroke="#818cf8" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <span dir="ltr" className="absolute start-4 top-3 font-formula text-2xl text-brand-100">{GLYPHS[id % GLYPHS.length]}</span>
    </div>
  );
}
