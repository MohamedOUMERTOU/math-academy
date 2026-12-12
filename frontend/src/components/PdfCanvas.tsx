import { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Spinner } from './ui/Spinner';
import { InlineError } from './ui/ErrorState';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 2.5;

/**
 * A PDF drawn page by page on canvases (pdf.js), without the browser's PDF toolbar: no download, no print, no
 * "save as" from the context menu. Used for students, who may read the course files but not take them away.
 * This only removes the ways to download offered by the page; it is not copy protection.
 */
export function PdfCanvas({ url, title, className }: { url: string; title: string; className?: string }) {
  const { t } = useTranslation();
  const holder = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pages, setPages] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let destroy: (() => void) | null = null;
    const node = holder.current;
    if (!node) return;
    node.replaceChildren();
    setFailed(false);

    void (async () => {
      try {
        // loaded on demand: the reader is only needed when a student opens a PDF
        const pdfjs = await import('pdfjs-dist');
        if (!pdfjs.GlobalWorkerOptions.workerPort) {
          // bundled by Vite as a plain .js worker: served with a JavaScript MIME type by any web server
          const { default: PdfWorker } = await import('pdfjs-dist/build/pdf.worker.min.mjs?worker');
          pdfjs.GlobalWorkerOptions.workerPort = new PdfWorker();
        }
        const task = pdfjs.getDocument({ url });
        destroy = () => void task.destroy();
        const pdf = await task.promise;
        if (cancelled) return;
        setPages(pdf.numPages);
        const width = Math.max(node.clientWidth - 32, 320);
        const ratio = window.devicePixelRatio || 1;
        for (let n = 1; n <= pdf.numPages && !cancelled; n++) {
          const page = await pdf.getPage(n);
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: (width / base.width) * zoom });
          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width * ratio);
          canvas.height = Math.floor(viewport.height * ratio);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          canvas.className = 'mx-auto mb-4 block bg-white shadow-sm';
          canvas.setAttribute('aria-label', t('pdf.page', { page: n, total: pdf.numPages }));
          node.appendChild(canvas);
          await page.render({ canvas, viewport, transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0] }).promise;
        }
      } catch (e) {
        console.error('PDF reader', e);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [url, zoom, t]);

  return (
    <div className={cn('flex h-full min-h-0 flex-col', className)}>
      <div className="flex items-center justify-end gap-2 border-b border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-600">
        {pages != null && <span className="me-auto">{t('pdf.pages', { count: pages })}</span>}
        <Button variant="ghost" className="size-8 p-0" disabled={zoom <= MIN_ZOOM} onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - 0.2))}
          aria-label={t('pdf.zoomOut')} title={t('pdf.zoomOut')}><Minus className="size-4" /></Button>
        <span className="w-12 text-center tabular-nums">{Math.round(zoom * 100)} %</span>
        <Button variant="ghost" className="size-8 p-0" disabled={zoom >= MAX_ZOOM} onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 0.2))}
          aria-label={t('pdf.zoomIn')} title={t('pdf.zoomIn')}><Plus className="size-4" /></Button>
      </div>
      <div role="document" aria-label={title} onContextMenu={(e) => e.preventDefault()}
        className="relative min-h-0 flex-1 overflow-auto bg-slate-100 p-4 select-none">
        {pages == null && !failed && <div className="grid h-40 place-items-center"><Spinner label={t('resources.preparingLink')} /></div>}
        {failed && <InlineError message={t('pdf.loadError')} />}
        <div ref={holder} />
      </div>
    </div>
  );
}
