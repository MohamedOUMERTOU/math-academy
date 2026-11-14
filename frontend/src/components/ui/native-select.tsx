import type { ComponentProps } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fieldClasses } from './input';

/** shadcn "native-select": a styled <select>, so it keeps working with react-hook-form's register(). */
function NativeSelect({ className, wrapperClassName, ...props }: ComponentProps<'select'> & { wrapperClassName?: string }) {
  return (
    <div className={cn('relative w-full', wrapperClassName)} data-slot="native-select-wrapper">
      <select data-slot="native-select" className={cn(fieldClasses, 'appearance-none pr-9', className)} {...props} />
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
    </div>
  );
}

export { NativeSelect };
