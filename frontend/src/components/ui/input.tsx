import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Shared look of text inputs, textareas and native selects. */
const fieldClasses =
  'block w-full rounded-xl border border-input bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm transition outline-none placeholder:text-slate-400 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:bg-slate-100 aria-invalid:border-red-400 aria-invalid:focus-visible:border-red-500 aria-invalid:focus-visible:ring-red-500/20';

function Input({ className, type, ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(fieldClasses, 'file:me-3 file:border-0 file:bg-transparent file:text-sm file:font-medium', className)}
      {...props}
    />
  );
}

export { fieldClasses, Input };
