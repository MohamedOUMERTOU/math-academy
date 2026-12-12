import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, ExternalLink, Eye, Maximize2 } from 'lucide-react';
import type { Resource } from '@/types';
import { learningApi } from '@/services/learningApi';
import { ResourceIcon } from './ResourceIcon';
import { FileViewerDialog, type ViewedFile } from './FileViewerDialog';
import { PdfCanvas } from './PdfCanvas';
import { useCanDownloadFiles } from '@/hooks/useCanDownloadFiles';
import { Spinner } from './ui/Spinner';
import { InlineError } from './ui/ErrorState';
import { errorMessage } from '@/services/api';
import { formatBytes, resourceTypeLabel, toEmbedUrl } from '@/utils/format';
import { Button, buttonVariants } from '@/components/ui/button';
import { cardClasses } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

/**
 * Lists lesson resources. Protected files are opened through short-lived signed URLs
 * fetched on demand from the API (enrolment is checked server-side).
 */
export function ResourceViewer({ resources, openCourse = false }: {
  resources: Resource[];
  /** Opens the first PDF and the first video right away (the course on the lesson page). */
  openCourse?: boolean;
}) {
  const [openIds, setOpenIds] = useState<Set<number>>(() => new Set(openCourse
    ? [resources.find((r) => r.type === 'PDF')?.id, resources.find((r) => r.type === 'VIDEO')?.id].filter((id): id is number => id != null)
    : []));
  const toggle = (id: number) => setOpenIds((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const { t } = useTranslation();
  if (resources.length === 0) return <p className="text-sm text-slate-500">{t('resources.empty')}</p>;
  return (
    <ul className="space-y-3">
      {resources.map((r) => (
        <li key={r.id} className={cn(cardClasses, 'overflow-hidden')}>
          <div className="flex items-center gap-3 p-4">
            <ResourceIcon type={r.type} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-slate-800">{r.title}</p>
              <p className="text-xs text-slate-500">
                {resourceTypeLabel(r.type)}
                {r.sizeBytes ? ` · ${formatBytes(r.sizeBytes)}` : ''}
              </p>
            </div>
            <Button variant="outline" className="px-3 py-2" onClick={() => toggle(r.id)} aria-expanded={openIds.has(r.id)}>
              <Eye className="size-4" /> {openIds.has(r.id) ? t('buttons.close') : t('buttons.open')}
            </Button>
          </div>
          {openIds.has(r.id) && <ResourcePreview resource={r} />}
        </li>
      ))}
    </ul>
  );
}

/** A lesson file as the viewer window shows it. */
export const viewedResource = (r: Resource): ViewedFile => ({
  cacheKey: ['resource', r.id], title: r.title, type: r.type, fetchUrl: () => learningApi.accessUrl(r.id),
});

/** The file shown in the page: PDF reader, video player, YouTube / Vimeo player or image, through a short-lived link. */
export function ResourcePreview({ resource }: { resource: Resource }) {
  const [enlarged, setEnlarged] = useState(false);
  const { data, isLoading, error } = useQuery({
    queryKey: ['resource-url', resource.id],
    queryFn: () => learningApi.accessUrl(resource.id),
    staleTime: 5 * 60_000, // signed URLs are valid ~10 min
  });
  const { t } = useTranslation();
  const canDownload = useCanDownloadFiles();
  const readOnly = resource.type === 'PDF' && !canDownload;

  if (isLoading) return <div className="border-t border-slate-100 p-4"><Spinner label={t('resources.preparingLink')} /></div>;
  if (error || !data) return <div className="border-t border-slate-100 p-4"><InlineError message={errorMessage(error)} /></div>;

  const embed = resource.type === 'VIDEO' || resource.type === 'LINK' ? toEmbedUrl(data.url) : null;
  return (
    <div className="border-t border-slate-100 bg-slate-50 p-4">
      {resource.type === 'PDF' && (readOnly
        ? <div className="h-[70vh] overflow-hidden rounded-xl border border-slate-200"><PdfCanvas url={data.url} title={resource.title} /></div>
        : <iframe src={data.url} title={resource.title} className="h-[70vh] w-full rounded-xl border border-slate-200 bg-white" />)}
      {resource.type === 'VIDEO' && resource.externalUrl == null && (
        <video src={data.url} controls preload="metadata" className="w-full rounded-xl bg-black" />
      )}
      {embed && (
        <div className="aspect-video">
          <iframe src={embed} title={resource.title} className="h-full w-full rounded-xl" allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen />
        </div>
      )}
      {resource.type === 'IMAGE' && <img src={data.url} alt={resource.title} className="mx-auto max-h-[70vh] rounded-xl" />}
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        {resource.type !== 'LINK' && (
          <Button variant="outline" onClick={() => setEnlarged(true)}><Maximize2 className="size-4" /> {t('viewer.enlarge')}</Button>
        )}
        {!readOnly && <a href={data.url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: 'outline' })}>
          {resource.type === 'LINK' ? <ExternalLink className="size-4" /> : <Download className="size-4" />}
          {resource.type === 'LINK' ? t('buttons.openLink') : t('buttons.openInNewTab')}
        </a>}
      </div>
      <FileViewerDialog file={enlarged ? viewedResource(resource) : null} onClose={() => setEnlarged(false)} />
    </div>
  );
}
