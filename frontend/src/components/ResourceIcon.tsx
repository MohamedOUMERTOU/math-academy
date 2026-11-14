import { File, FileText, Film, Image, Link2 } from 'lucide-react';
import type { ResourceType } from '@/types';

export function ResourceIcon({ type, className = 'size-5' }: { type: ResourceType; className?: string }) {
  switch (type) {
    case 'PDF':
      return <FileText className={`${className} text-red-500`} aria-hidden />;
    case 'VIDEO':
      return <Film className={`${className} text-violet-500`} aria-hidden />;
    case 'IMAGE':
      return <Image className={`${className} text-emerald-500`} aria-hidden />;
    case 'LINK':
      return <Link2 className={`${className} text-brand-500`} aria-hidden />;
    default:
      return <File className={`${className} text-slate-500`} aria-hidden />;
  }
}
