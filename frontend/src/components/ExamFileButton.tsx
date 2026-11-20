import { useState } from 'react';
import { FileText } from 'lucide-react';
import { learningApi } from '@/services/learningApi';
import { errorMessage } from '@/services/api';
import { PdfEye } from './PdfPreview';
import { openSignedUrl } from '@/utils/openSignedUrl';
import { useToast } from './ui/Toast';
import { Button } from '@/components/ui/button';

/** Opens an exam paper or solution (any status for its teachers and administrators). */
export function ExamFileButton({ examId, part, label, disabled }: {
  examId: number; part: 'subject' | 'solution'; label: string; disabled?: boolean;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <>
    <Button variant="outline" className="px-3 py-1.5 text-sm" disabled={disabled || busy}
      onClick={() => {
        setBusy(true);
        void openSignedUrl(() => learningApi.examUrl(examId, part), (e) => toast.error(errorMessage(e))).finally(() => setBusy(false));
      }}>
      <FileText className="size-4" /> {label}
    </Button>
    {!disabled && <PdfEye cacheKey={['exam', examId, part]} fetchUrl={() => learningApi.examUrl(examId, part)} title={label} />}
    </>
  );
}
