import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AccessUrl } from '@/types';
import { errorMessage } from '@/services/api';
import { Spinner } from './ui/Spinner';
import { InlineError } from './ui/ErrorState';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';

/**
 * Eye button that shows a PDF inside the page, on its own line under the button's row (the row must wrap:
 * {@code flex flex-wrap}). The short-lived link is fetched when the preview opens.
 */
export function PdfEye({ cacheKey, fetchUrl, title, disabled, className }: {
  /** Identifies the file, e.g. ['resource', 12] or ['exam', 3, 'subject']. */
  cacheKey: (string | number)[];
  fetchUrl: () => Promise<AccessUrl>;
  title: string;
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const label = open ? t('pdf.hide', { title }) : t('pdf.show', { title });
  return (
    <>
      <Button variant="outline" className={cn('size-9 shrink-0 p-0', open && 'border-brand-300 bg-brand-50 text-brand-700', className)}
        disabled={disabled} aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen((o) => !o)}>
        {open ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </Button>
      {open && <div className="w-full basis-full"><PdfFrame cacheKey={cacheKey} fetchUrl={fetchUrl} title={title} /></div>}
    </>
  );
}

function PdfFrame({ cacheKey, fetchUrl, title }: { cacheKey: (string | number)[]; fetchUrl: () => Promise<AccessUrl>; title: string }) {
  const { t } = useTranslation();
  const { data, isLoading, error } = useQuery({
    queryKey: ['pdf-url', ...cacheKey],
    queryFn: fetchUrl,
    staleTime: 5 * 60_000, // signed links are valid about 10 minutes
  });
  if (isLoading) return <div className="py-4"><Spinner label={t('resources.preparingLink')} /></div>;
  if (error || !data) return <InlineError message={errorMessage(error)} />;
  return <iframe src={data.url} title={title} className="mt-1 h-[70vh] w-full rounded-xl border border-slate-200 bg-white" />;
}
