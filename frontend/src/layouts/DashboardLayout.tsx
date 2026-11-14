import { Suspense, useState } from 'react';
import { PageSpinner } from '@/components/ui/Spinner';
import { Link, NavLink, Outlet } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  Bell, BookOpen, ClipboardCheck, ClipboardList, FileSearch, FolderTree, Home, LayoutDashboard, LibraryBig, LogOut, Mail,
  Menu, FileText, ScrollText, Settings, Users, UserCircle,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { NotificationBell } from '@/components/NotificationBell';
import { useAuth } from '@/auth/AuthContext';
import type { UserRole } from '@/types';
import { cn } from '@/utils/cn';
import { Button, buttonVariants } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV_BY_ROLE: Record<UserRole, { title: string; items: NavItem[] }> = {
  STUDENT: {
    title: 'Élève',
    items: [
      { to: '/student', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
      { to: '/student/enrollments', label: 'Mes programmes', icon: BookOpen },
      { to: '/student/results', label: 'Mes résultats', icon: ClipboardCheck },
      { to: '/curricula', label: 'Parcourir les programmes', icon: LibraryBig },
    ],
  },
  TEACHER: {
    title: 'Enseignant',
    items: [
      { to: '/teacher', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
      { to: '/teacher/lessons', label: 'Mes leçons', icon: BookOpen },
      { to: '/teacher/exams', label: 'Examens nationaux', icon: FileText },
      { to: '/teacher/corrections', label: 'Corrections', icon: ClipboardCheck },
    ],
  },
  ADMIN: {
    title: 'Administration',
    items: [
      { to: '/admin', label: 'Vue d’ensemble', icon: LayoutDashboard, end: true },
      { to: '/admin/curricula', label: 'Programmes', icon: FolderTree },
      { to: '/admin/reviews', label: 'Validations', icon: FileSearch },
      { to: '/admin/enrollments', label: 'Inscriptions', icon: ClipboardList },
      { to: '/admin/users', label: 'Utilisateurs', icon: Users },
      { to: '/admin/settings', label: 'Paramètres', icon: Settings },
      { to: '/admin/audit', label: 'Journal d’audit', icon: ScrollText },
      { to: '/admin/messages', label: 'Messages', icon: Mail },
    ],
  },
};

const ROLE_ORDER: UserRole[] = ['ADMIN', 'TEACHER', 'STUDENT'];

export function DashboardLayout() {
  const { roles, displayName, email, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const sections = ROLE_ORDER.filter((r) => roles.includes(r)).map((r) => NAV_BY_ROLE[r]);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo />
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4" aria-label="Espace">
        {sections.map((section) => (
          <div key={section.title}>
            <p className="px-3 pb-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">{section.title}</p>
            <ul className="space-y-1">
              {section.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                        isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                      )
                    }
                  >
                    <item.icon className="size-[18px]" aria-hidden />
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <p className="px-3 pb-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">Compte</p>
          <ul className="space-y-1">
            {[
              { to: '/notifications', label: 'Notifications', icon: Bell },
              { to: '/profile', label: 'Profil', icon: UserCircle },
              { to: '/', label: 'Site public', icon: Home },
            ].map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                      isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                    )
                  }
                >
                  <item.icon className="size-[18px]" aria-hidden />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      </nav>
      <div className="border-t border-slate-100 p-4">
        <div className="flex items-center gap-3">
          <div className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-violet-500 text-sm font-bold text-white">
            {(displayName ?? '?').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-800">{displayName}</p>
            <p className="truncate text-xs text-slate-500">{email}</p>
          </div>
          <Button onClick={logout} variant="ghost" className="p-2" aria-label="Se déconnecter" title="Se déconnecter">
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white lg:block">{sidebar}</aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="lg:hidden" aria-describedby={undefined}>
          <SheetTitle className="sr-only">Menu</SheetTitle>
          {sidebar}
        </SheetContent>
      </Sheet>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/85 px-4 backdrop-blur sm:px-6">
          <Button variant="ghost" className="p-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Ouvrir le menu">
            <Menu className="size-5" />
          </Button>
          <Link to="/curricula" className="hidden text-sm text-slate-500 hover:text-slate-800 sm:block">
            Explorer les programmes →
          </Link>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <Link to="/profile" className={cn(buttonVariants({ variant: 'ghost' }), 'p-2')} aria-label="Profil">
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
