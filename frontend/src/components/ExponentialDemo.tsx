import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** Length of one loop, in milliseconds. */
const LOOP_MS = 10000;
/** Share of the loop spent drawing the curve; the rest moves the tangent along it. */
const DRAW_SHARE = 0.35;

// Board coordinates: origin at (290, 220), one unit = 45 px.
const X = (x: number) => 290 + 45 * x;
const Y = (y: number) => 220 - 45 * y;
const X_MIN = -6;
const X_MAX = 1.6;
const A_START = -3;
const A_END = 1.3;

const CURVE = Array.from({ length: 77 }, (_, i) => {
  const x = X_MIN + ((X_MAX - X_MIN) * i) / 76;
  return `${i === 0 ? 'M' : 'L'}${X(x).toFixed(1)} ${Y(Math.exp(x)).toFixed(1)}`;
}).join(' ');

/** One decimal, with a true minus sign. */
const num = (v: number) => v.toFixed(1).replace("-", "−");

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * A short looping "video" of the exponential function: the curve of eˣ draws itself, then a point
 * travels along it with its tangent, whose slope is eᵃ and which always crosses the x-axis at a − 1.
 */
export function ExponentialDemo() {
  const { t } = useTranslation('public');
  const [progress, setProgress] = useState(reducedMotion() ? DRAW_SHARE + (1 - DRAW_SHARE) * (-A_START / (A_END - A_START)) : 0);
  const [playing, setPlaying] = useState(!reducedMotion());

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const start = performance.now() - progress * LOOP_MS;
    const tick = (now: number) => {
      setProgress(((now - start) % LOOP_MS) / LOOP_MS);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // progress is only read when (re)starting, so the loop resumes where it was paused
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const drawn = Math.min(progress / DRAW_SHARE, 1);
  const moving = progress > DRAW_SHARE;
  const s = moving ? (progress - DRAW_SHARE) / (1 - DRAW_SHARE) : 0;
  const a = A_START + (A_END - A_START) * (0.5 - 0.5 * Math.cos(Math.PI * s)); // ease in-out
  const ea = Math.exp(a);
  // Tangent y = eᵃ(x − a + 1), drawn from a − 2.2 to a + 1.2
  const t1 = a - 2.2;
  const t2 = a + 1.2;

  return (
    <div className="overflow-hidden rounded-[20px] bg-white text-slate-900 shadow-[0_40px_80px_-24px_rgba(11,21,51,0.28)]">
      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? t('home.demoPause') : t('home.demoPlay')}
        className="group relative block aspect-video w-full cursor-pointer bg-ink-900"
      >
        <svg aria-hidden className="absolute inset-0 h-full w-full" viewBox="0 0 480 270" preserveAspectRatio="xMidYMid slice">
          <defs>
            <clipPath id="exp-board"><rect width="480" height="270" /></clipPath>
          </defs>
          <g clipPath="url(#exp-board)">
            {/* Axes and unit marks */}
            <path d={`M10 ${Y(0)}H470M${X(0)} 10V260`} stroke="#2b3b78" strokeWidth="1.5" />
            {[-5, -4, -3, -2, -1, 1].map((k) => <path key={k} d={`M${X(k)} ${Y(0) - 4}V${Y(0) + 4}`} stroke="#2b3b78" strokeWidth="1.5" />)}
            <path d={`M${X(0) - 4} ${Y(1)}H${X(0) + 4}`} stroke="#2b3b78" strokeWidth="1.5" />
            <text x={X(0) + 8} y={Y(1) + 4} fill="#6b7bb8" fontSize="12">1</text>

            {/* Curve of eˣ, drawn progressively */}
            <path d={CURVE} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - drawn} fill="none" stroke="#818cf8" strokeWidth="3.5" strokeLinecap="round" />
            {drawn >= 1 && <circle cx={X(0)} cy={Y(1)} r="4" fill="#818cf8" />}

            {moving && (
              <>
                {/* Tangent at (a, eᵃ) and where it meets the x-axis */}
                <path d={`M${X(t1)} ${Y(ea * (t1 - a + 1))}L${X(t2)} ${Y(ea * (t2 - a + 1))}`} stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
                <path d={`M${X(a)} ${Y(ea)}V${Y(0)}`} stroke="#fbbf24" strokeWidth="1" strokeDasharray="4 4" opacity="0.6" />
                <circle cx={X(a - 1)} cy={Y(0)} r="3.5" fill="#fbbf24" />
                <circle cx={X(a)} cy={Y(ea)} r="7" fill="#f59e0b" />
              </>
            )}
          </g>
        </svg>

        <p dir="ltr" className="absolute start-6 top-5 text-start font-formula text-2xl text-white">
          f(x) = e<sup>x</sup>
        </p>
        {moving && (
          <p dir="ltr" className="absolute end-6 top-5 text-end font-formula text-lg text-amber-300">
            f′({num(a)}) = e<sup>{num(a)}</sup> ≈ {ea.toFixed(2)}
          </p>
        )}

        <span className={`absolute start-1/2 top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-brand-600 transition-opacity rtl:translate-x-1/2 ${playing ? 'opacity-0 group-hover:opacity-90 group-focus-visible:opacity-90' : 'opacity-100'}`}>
          {playing ? <Pause className="size-7 fill-current" /> : <Play className="size-7 fill-current" />}
        </span>
        <span className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
          <span className="block h-full bg-amber-500" style={{ width: `${progress * 100}%` }} />
        </span>
      </button>
      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <p className="font-display font-bold">{t('home.demoLesson')}</p>
        <p className="text-sm text-slate-600">{t('home.demoProgress')}</p>
      </div>
    </div>
  );
}
