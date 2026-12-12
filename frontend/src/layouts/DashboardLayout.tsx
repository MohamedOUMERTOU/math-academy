import { Suspense, useState } from 'react';
import { PageSpinner } from '@/components/ui/Spinner';
import { Link, NavLink, Outlet } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  Bell, BookOpen, ChevronDown, ClipboardCheck, ClipboardList, FileSearch, FolderTree, Home, LayoutDashboard, LibraryBig, LogOut, Mail,
  Menu, MessageCircleQuestion, PanelLeftClose, PanelLeftOpen, NotebookPen, FileText, ScrollText, Settings, Users, UserCircle,
} from 'lucide-react';
import { Logo, LogoMark } from '@/components/Logo';
import { NotificationBell } from '@/components/NotificationBell';
import { useAuth } from '@/auth/AuthContext';
import type { UserRole } from '@/types';
import { cn } from '@/utils/cn';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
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
      { to: '/teacher/lessons', label: 'nav.myCurricula', icon: BookOpen },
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

const COLLAPSE_KEY = 'ma.sidebarCollapsed';

export function DashboardLayout() {
  const { roles, displayName, email, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  // Desktop only: the sidebar can be folded down to its icons; the choice is remembered.
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');
  const { t } = useTranslation();

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      return !c;
    });
  };

  const sections = ROLE_ORDER.filter((r) => roles.includes(r)).map((r) => ({ role: r, ...NAV_BY_ROLE[r] }));
  const accountItems: NavItem[] = [
    { to: '/profile', label: 'nav.profile', icon: UserCircle, end: true },
    { to: '/notifications', label: 'nav.notifications', icon: Bell, end: true },
    { to: '/', label: 'nav.publicSite', icon: Home, end: true },
  ];
  const groups = [
    ...sections.map((s) => ({ key: s.role, title: t(`nav.groups.${s.role}`), items: s.items })),
    { key: 'account', title: t('nav.groups.account'), items: accountItems },
  ];

  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  // Desktop only (hidden in the mobile drawer): folds the sidebar down to its icons.
  const toggleButton = (
    <button type="button" onClick={toggleCollapsed}
      className={cn('flex min-h-11 w-full items-center rounded-xl text-[15px] font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-ink-950',
        collapsed ? 'justify-center' : 'gap-3 px-3')}
      aria-label={collapsed ? t('buttons.expandMenu') : undefined}
      title={collapsed ? t('buttons.expandMenu') : undefined} aria-expanded={!collapsed}>
      <ToggleIcon className="size-[18px] shrink-0 rtl:-scale-x-100" aria-hidden />
      {!collapsed && t('buttons.collapseMenu')}
    </button>
  );
  const initial = (displayName ?? '?').charAt(0).toUpperCase();
  const mainRole = ROLE_ORDER.find((r) => roles.includes(r));

  const renderSidebar = (compact: boolean, withToggle: boolean) => (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-[72px] items-center', compact ? 'justify-center' : 'px-5')}>
        {compact ? (
          <Link to="/" aria-label={t('app.home')}><LogoMark /></Link>
        ) : (
          <Logo />
        )}
      </div>
      <nav className={cn('flex-1 overflow-y-auto py-4', compact ? 'space-y-3 px-2' : 'space-y-6 px-3')} aria-label={t('nav.workspace')}>
        {groups.map((group, gi) => (
          <div key={group.key}>
            {compact ? (
              gi > 0 && <div className="mx-2 mb-3 h-px bg-slate-200" aria-hidden />
            ) : (
              <p className="px-3 pb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">{group.title}</p>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    title={compact ? t(item.label) : undefined}
                    aria-label={compact ? t(item.label) : undefined}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-11 items-center rounded-xl py-2.5 text-[15px] font-semibold transition',
                        compact ? 'justify-center px-0' : 'gap-3 px-3',
                        isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-100 hover:text-ink-950',
                      )
                    }
                  >
                    <item.icon className="size-[18px] shrink-0" aria-hidden />
                    {!compact && t(item.label)}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      {withToggle && (
        <div className={cn('border-t border-slate-100', compact ? 'p-2' : 'p-3')}>{toggleButton}</div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className={cn('fixed inset-y-0 start-0 z-30 hidden border-e border-slate-200 bg-white text-ink-950 transition-[width] lg:block', collapsed ? 'w-[72px]' : 'w-64')}>
        {renderSidebar(collapsed, true)}
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="start" className="bg-white text-ink-950 lg:hidden" aria-describedby={undefined}>
          <SheetTitle className="sr-only">{t('nav.menu')}</SheetTitle>
          {renderSidebar(false, false)}
        </SheetContent>
      </Sheet>

      <div className={cn('transition-[padding]', collapsed ? 'lg:ps-[72px]' : 'lg:ps-64')}>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <Button variant="ghost" className="p-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label={t('buttons.openMenu')}>
              <Menu className="size-5" />
            </Button>
            <Link to="/curricula" className="hidden text-sm font-medium text-slate-600 hover:text-brand-700 sm:block">
              {t('nav.explore')}
            </Link>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <LanguageSwitcher compact />
            <NotificationBell />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label={t('nav.accountMenu')}
                  className="flex min-h-11 items-center gap-2 rounded-full p-1 transition hover:bg-slate-100 data-[state=open]:bg-brand-50 sm:pe-3">
                  <span className="grid size-8 place-items-center rounded-full bg-brand-600 text-[13px] font-bold text-white">{initial}</span>
                  <span className="hidden max-w-40 truncate text-sm font-semibold text-ink-950 sm:inline">{displayName}</span>
                  <ChevronDown className="hidden size-4 text-slate-500 sm:inline" aria-hidden />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72 p-1.5">
                <div className="flex items-center gap-3 p-2.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-600 font-bold text-white">{initial}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink-950">{displayName}</p>
                    <p className="truncate text-xs text-slate-500">{email}</p>
                    {mainRole && (
                      <span className="mt-1 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-800">{t(`roles.${mainRole}`)}</span>
                    )}
                  </div>
                </div>
                <DropdownMenuSeparator />
                {accountItems.map((item) => (
                  <DropdownMenuItem key={item.to} asChild>
                    <Link to={item.to}><item.icon aria-hidden />{t(item.label)}</Link>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={logout} className="font-semibold text-red-700 data-[highlighted]:bg-red-50 data-[highlighted]:text-red-700">
                  <LogOut className="rtl:-scale-x-100" aria-hidden />{t('buttons.logout')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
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
