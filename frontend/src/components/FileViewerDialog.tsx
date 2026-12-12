import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Maximize2, Minimize2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AccessUrl, ResourceType } from '@/types';
import { errorMessage } from '@/services/api';
import { toEmbedUrl } from '@/utils/format';
import { Dialog, DialogClose, DialogContent, DialogTitle } from './ui/dialog';
import { Spinner } from './ui/Spinner';
import { InlineError } from './ui/ErrorState';
import { Button, buttonVariants } from './ui/button';
import { PdfCanvas } from './PdfCanvas';
import { useCanDownloadFiles } from '@/hooks/useCanDownloadFiles';
import { cn } from '@/lib/utils';

export interface ViewedFile {
  /** Identifies the file for the link cache, e.g. ['resource', 12] or ['exam', 3, 'subject']. */
  cacheKey: (string | number)[];
  title: string;
  type: ResourceType;
  /** Short-lived link to the file (or the external URL of a video / link). */
  fetchUrl: () => Promise<AccessUrl>;
}

/**
 * A file shown in a large window: PDF reader, video player (file, YouTube or Vimeo) or image, with buttons to
 * go full screen, open it in a new tab, and close.
 */
export function FileViewerDialog({ file, onClose }: { file: ViewedFile | null; onClose: () => void }) {
  return (
    <Dialog open={file != null} onOpenChange={(open) => !open && onClose()}>
      {file && <Viewer file={file} />}
    </Dialog>
  );
}

function Viewer({ file }: { file: ViewedFile }) {
  const { t } = useTranslation();
  const canDownload = useCanDownloadFiles();
  const readOnly = file.type === 'PDF' && !canDownload;
  const box = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const { data, isLoading, error } = useQuery({
    queryKey: ['file-url', ...file.cacheKey],
    queryFn: file.fetchUrl,
    staleTime: 5 * 60_000, // signed links are valid about 10 minutes
  });

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement != null && document.fullscreenElement === box.current);
    document.addEventListener('fullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void box.current?.requestFullscreen?.().catch(() => {});
  };

  const embed = data && (file.type === 'VIDEO' || file.type === 'LINK') ? toEmbedUrl(data.url) : null;
  const fullscreenLabel = fullscreen ? t('viewer.exitFullscreen') : t('viewer.fullscreen');

  return (
    <DialogContent showCloseButton={false} aria-describedby={undefined}
      className="h-[90vh] max-h-none max-w-6xl gap-0 overflow-hidden p-0">
      <div ref={box} className="flex h-full min-h-0 flex-col bg-white">
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2.5">
          <DialogTitle dir="auto" className="min-w-0 flex-1 truncate text-base">{file.title}</DialogTitle>
          <Button variant="ghost" className="size-10 p-0" onClick={toggleFullscreen} aria-label={fullscreenLabel} title={fullscreenLabel}>
            {fullscreen ? <Minimize2 className="size-5" /> : <Maximize2 className="size-5" />}
          </Button>
          {data && !readOnly && (
            <a href={data.url} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: 'ghost' }), 'size-10 p-0')}
              aria-label={t('buttons.openInNewTab')} title={t('buttons.openInNewTab')}>
              <ExternalLink className="size-5" />
            </a>
          )}
          <DialogClose className={cn(buttonVariants({ variant: 'ghost' }), 'size-10 p-0')} aria-label={t('buttons.close')} title={t('buttons.close')}>
            <X className="size-5" />
          </DialogClose>
        </div>
        <div className="min-h-0 flex-1 bg-slate-100">
          {isLoading && <div className="grid h-full place-items-center"><Spinner label={t('resources.preparingLink')} /></div>}
          {(error || (!isLoading && !data)) && <div className="p-6"><InlineError message={errorMessage(error)} /></div>}
          {data && file.type === 'PDF' && (readOnly
            ? <PdfCanvas url={data.url} title={file.title} />
            : <iframe src={data.url} title={file.title} className="h-full w-full bg-white" />)}
          {data && embed && (
            <iframe src={embed} title={file.title} className="h-full w-full bg-black" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          )}
          {data && file.type === 'VIDEO' && !embed && <video src={data.url} controls autoPlay className="h-full w-full bg-black" />}
          {data && file.type === 'IMAGE' && <img src={data.url} alt={file.title} className="mx-auto h-full object-contain" />}
          {data && file.type !== 'PDF' && file.type !== 'IMAGE' && file.type !== 'VIDEO' && !embed && (
            <div className="grid h-full place-items-center p-6">
              <a href={data.url} target="_blank" rel="noopener noreferrer" className={buttonVariants()}><ExternalLink className="size-4" /> {t('buttons.openLink')}</a>
            </div>
          )}
        </div>
      </div>
    </DialogContent>
  );
}
