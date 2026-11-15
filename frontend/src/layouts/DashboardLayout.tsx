import { Suspense, useState } from 'react';
import { PageSpinner } from '@/components/ui/Spinner';
import { Link, NavLink, Outlet } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  Bell, BookOpen, ClipboardCheck, ClipboardList, FileSearch, FolderTree, Home, LayoutDashboard, LibraryBig, LogOut, Mail,
  Menu, MessageCircleQuestion, NotebookPen, FileText, ScrollText, Settings, Users, UserCircle,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { NotificationBell } from '@/components/NotificationBell';
import { useAuth } from '@/auth/AuthContext';
import type { UserRole } from '@/types';
import { cn } from '@/utils/cn';
import { Button, buttonVariants } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { useTranslation } from 'react-i18next';

interface NavItem {
  to: string;
  label: NavLabel;
  icon: LucideIcon;
  end?: boolean;
}

type NavLabel = 'nav.dashboard' | 'nav.myCurricula' | 'nav.myResults' | 'nav.mistakes' | 'nav.questions' | 'nav.browseCurricula' | 'nav.myLessons' | 'nav.exams'
  | 'nav.corrections' | 'nav.overview' | 'nav.adminCurricula' | 'nav.reviews' | 'nav.enrollments' | 'nav.users' | 'nav.settings'
  | 'nav.audit' | 'nav.messages' | 'nav.notifications' | 'nav.profile' | 'nav.publicSite';

const NAV_BY_ROLE: Record<UserRole, { items: NavItem[] }> = {
  STUDENT: {
    items: [
      { to: '/student', label: 'nav.dashboard', icon: LayoutDashboard, end: true },
      { to: '/student/enrollments', label: 'nav.myCurricula', icon: BookOpen },
      { to: '/student/results', label: 'nav.myResults', icon: ClipboardCheck },
      { to: '/student/mistakes', label: 'nav.mistakes', icon: NotebookPen },
      { to: '/curricula', label: 'nav.browseCurricula', icon: LibraryBig },
    ],
  },
  TEACHER: {
    items: [
      { to: '/teacher', label: 'nav.dashboard', icon: LayoutDashboard, end: true },
      { to: '/teacher/lessons', label: 'nav.myLessons', icon: BookOpen },
      { to: '/teacher/exams', label: 'nav.exams', icon: FileText },
      { to: '/teacher/corrections', label: 'nav.corrections', icon: ClipboardCheck },
      { to: '/teacher/questions', label: 'nav.questions', icon: MessageCircleQuestion },
    ],
  },
  ADMIN: {
    items: [
      { to: '/admin', label: 'nav.overview', icon: LayoutDashboard, end: true },
      { to: '/admin/curricula', label: 'nav.adminCurricula', icon: FolderTree },
      { to: '/admin/reviews', label: 'nav.reviews', icon: FileSearch },
      { to: '/admin/enrollments', label: 'nav.enrollments', icon: ClipboardList },
      { to: '/admin/users', label: 'nav.users', icon: Users },
      { to: '/admin/settings', label: 'nav.settings', icon: Settings },
      { to: '/admin/audit', label: 'nav.audit', icon: ScrollText },
      { to: '/admin/messages', label: 'nav.messages', icon: Mail },
    ],
  },
};

const ROLE_ORDER: UserRole[] = ['ADMIN', 'TEACHER', 'STUDENT'];

export function DashboardLayout() {
  const { roles, displayName, email, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t } = useTranslation();

  const sections = ROLE_ORDER.filter((r) => roles.includes(r)).map((r) => ({ role: r, ...NAV_BY_ROLE[r] }));

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-[72px] items-center px-5">
        <Logo onDark />
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label={t('nav.workspace')}>
        {sections.map((section) => (
          <div key={section.role}>
            <p className="px-3 pb-2 text-xs font-semibold tracking-wider text-brand-300 uppercase">{t(`nav.groups.${section.role}`)}</p>
            <ul className="space-y-1">
              {section.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold transition',
                        isActive ? 'bg-ink-800 text-white' : 'text-brand-200 hover:bg-ink-900 hover:text-white',
                      )
                    }
                  >
                    <item.icon className="size-[18px]" aria-hidden />
                    {t(item.label)}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <p className="px-3 pb-2 text-xs font-semibold tracking-wider text-brand-300 uppercase">{t('nav.groups.account')}</p>
          <ul className="space-y-1">
            {[
              { to: '/notifications', label: 'nav.notifications' as const, icon: Bell },
              { to: '/profile', label: 'nav.profile' as const, icon: UserCircle },
              { to: '/', label: 'nav.publicSite' as const, icon: Home },
            ].map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold transition',
                      isActive ? 'bg-ink-800 text-white' : 'text-brand-200 hover:bg-ink-900 hover:text-white',
                    )
                  }
                >
                  <item.icon className="size-[18px]" aria-hidden />
                  {t(item.label)}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      </nav>
      <div className="p-3">
        <div className="flex items-center gap-3 rounded-xl bg-ink-900 p-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">
            {(displayName ?? '?').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{displayName}</p>
            <p className="truncate text-xs text-brand-200">{email}</p>
          </div>
          <Button onClick={logout} variant="ghost" className="size-10 p-0 text-brand-200 hover:bg-ink-800 hover:text-white" aria-label={t('buttons.logout')} title={t('buttons.logout')}>
            <LogOut className="size-4 rtl:-scale-x-100" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 bg-ink-950 text-white lg:block">{sidebar}</aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="start" className="border-ink-800 bg-ink-950 text-white lg:hidden" aria-describedby={undefined}>
          <SheetTitle className="sr-only">{t('nav.menu')}</SheetTitle>
          {sidebar}
        </SheetContent>
      </Sheet>

      <div className="lg:ps-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <Button variant="ghost" className="p-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label={t('buttons.openMenu')}>
            <Menu className="size-5" />
          </Button>
          <Link to="/curricula" className="hidden text-sm font-medium text-slate-600 hover:text-brand-700 sm:block">
            {t('nav.explore')}
          </Link>
          <div className="flex items-center gap-1 sm:gap-2">
            <LanguageSwitcher compact />
            <NotificationBell />
            <Link to="/profile" className={cn(buttonVariants({ variant: 'ghost' }), 'p-2')} aria-label={t('nav.profile')}>
              <UserCircle className="size-5" />
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <Suspense fallback={<PageSpinner />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
