import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset [&>svg]:size-3',
  {
    variants: {
      variant: {
        slate: 'bg-slate-100 text-slate-700 ring-slate-500/15',
        blue: 'bg-brand-50 text-brand-700 ring-brand-600/15',
        violet: 'bg-violet-50 text-violet-700 ring-violet-600/15',
        green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
        amber: 'bg-amber-50 text-amber-800 ring-amber-600/20',
        red: 'bg-red-50 text-red-700 ring-red-600/15',
      },
    },
    defaultVariants: { variant: 'slate' },
  },
);

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>['variant']>;

function Badge({ className, variant, asChild = false, ...props }: ComponentProps<'span'> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'span';
  return <Comp data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
export type { BadgeVariant };
