import type { ComponentProps } from 'react';
import { Dialog as SheetPrimitive, Direction } from 'radix-ui';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CloseLabel } from './close-label';

function Sheet(props: ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetContent({
  className,
  children,
  side = 'start',
  ...props
}: ComponentProps<typeof SheetPrimitive.Content> & { side?: 'start' | 'end' | 'top' }) {
  // start/end are logical: the start side is on the right in Arabic (RTL)
  const rtl = Direction.useDirection() === 'rtl';
  const physical = side === 'top' ? 'top' : (side === 'start') !== rtl ? 'left' : 'right';
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Overlay className="fixed inset-0 z-50 bg-ink-950/55 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
      <SheetPrimitive.Content
        data-slot="sheet-content"
        className={cn(
          'fixed z-50 flex flex-col bg-white shadow-xl transition ease-in-out data-[state=open]:animate-in data-[state=open]:duration-300 data-[state=closed]:animate-out data-[state=closed]:duration-200',
          physical === 'left' && 'inset-y-0 left-0 h-full w-72 max-w-[85vw] data-[state=open]:slide-in-from-left data-[state=closed]:slide-out-to-left',
          physical === 'right' && 'inset-y-0 right-0 h-full w-72 max-w-[85vw] data-[state=open]:slide-in-from-right data-[state=closed]:slide-out-to-right',
          physical === 'top' && 'inset-x-0 top-0 max-h-[90vh] overflow-y-auto data-[state=open]:slide-in-from-top data-[state=closed]:slide-out-to-top',
          className,
        )}
        {...props}
      >
        {children}
        <SheetPrimitive.Close className="absolute top-3 end-3 grid size-11 place-items-center rounded-lg opacity-80 hover:bg-current/10 hover:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none">
          <X className="size-5" />
          <span className="sr-only"><CloseLabel /></span>
        </SheetPrimitive.Close>
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  );
}

function SheetTitle({ className, ...props }: ComponentProps<typeof SheetPrimitive.Title>) {
  return <SheetPrimitive.Title className={cn('font-semibold', className)} {...props} />;
}

function SheetDescription({ className, ...props }: ComponentProps<typeof SheetPrimitive.Description>) {
  return <SheetPrimitive.Description className={cn('text-sm text-muted-foreground', className)} {...props} />;
}

export { Sheet, SheetContent, SheetDescription, SheetTitle };
