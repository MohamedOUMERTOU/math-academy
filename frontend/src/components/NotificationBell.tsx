import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useUnreadCount } from '@/hooks/queries';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function NotificationBell() {
  const { data: count = 0 } = useUnreadCount();
  return (
    <Link to="/notifications" className={cn(buttonVariants({ variant: 'ghost' }), 'relative p-2')} aria-label={`Notifications (${count} non lues)`}>
      <Bell className="size-5" />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-violet-600 px-1 text-[11px] font-bold text-white">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}
