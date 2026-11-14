import type { ComponentProps } from 'react';
import { Label as LabelPrimitive } from 'radix-ui';
import { cn } from '@/lib/utils';

/** Label look, for text that labels a control without being a <label> (span inside a label, p above a group). */
const labelClasses = 'mb-1.5 block text-sm font-medium text-slate-700';

function Label({ className, ...props }: ComponentProps<typeof LabelPrimitive.Root>) {
  return <LabelPrimitive.Root data-slot="label" className={cn(labelClasses, className)} {...props} />;
}

export { Label, labelClasses };
