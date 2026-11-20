import { useState } from 'react';
import { Eye } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { AccessUrl } from '@/types';
import { Button } from './ui/button';
import { FileViewerDialog } from './FileViewerDialog';
import { cn } from '@/lib/utils';

/** Eye button that opens a PDF in a large window (with full screen). The short-lived link is fetched on opening. */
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
  const label = t('pdf.show', { title });
  return (
    <>
      <Button variant="outline" className={cn('size-9 shrink-0 p-0', className)} disabled={disabled}
        aria-label={label} title={label} onClick={() => setOpen(true)}>
        <Eye className="size-4" />
      </Button>
      <FileViewerDialog file={open ? { cacheKey, fetchUrl, title, type: 'PDF' } : null} onClose={() => setOpen(false)} />
    </>
  );
}
