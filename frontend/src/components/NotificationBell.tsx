import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useUnreadCount } from '@/hooks/queries';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

export function NotificationBell() {
  const { data: count = 0 } = useUnreadCount();
  const { t } = useTranslation();
  return (
    <Link to="/notifications" className={cn(buttonVariants({ variant: 'ghost' }), 'relative p-2')} aria-label={t('nav.notificationsUnread', { count })}>
      <Bell className="size-5" />
      {count > 0 && (
        <span className="absolute -top-0.5 -end-0.5 grid min-w-5 place-items-center rounded-full bg-violet-600 px-1 text-[11px] font-bold text-white">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}
