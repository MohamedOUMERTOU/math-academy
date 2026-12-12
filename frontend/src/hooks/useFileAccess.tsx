import { useState } from 'react';
import type { AccessUrl } from '@/types';
import { FileViewerDialog, type ViewedFile } from '@/components/FileViewerDialog';
import { openSignedUrl } from '@/utils/openSignedUrl';
import { useCanDownloadFiles } from './useCanDownloadFiles';

/**
 * Opens a PDF: in a new tab for teachers and administrators, in the reader window for students.
 * Render {@code viewer} once in the component that calls {@code openPdf}.
 */
export function usePdfOpener(onError: (e: unknown) => void) {
  const canDownload = useCanDownloadFiles();
  const [file, setFile] = useState<ViewedFile | null>(null);
  const openPdf = (cacheKey: (string | number)[], title: string, fetchUrl: () => Promise<AccessUrl>): Promise<void> => {
    if (canDownload) return openSignedUrl(fetchUrl, onError);
    setFile({ cacheKey, title, type: 'PDF', fetchUrl });
    return Promise.resolve();
  };
  const viewer = <FileViewerDialog file={file} onClose={() => setFile(null)} />;
  return { openPdf, viewer };
}
