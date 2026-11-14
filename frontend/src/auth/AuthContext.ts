import { createContext, useContext } from 'react';
import type { UserRole } from '@/types';

export interface AuthState {
  initialized: boolean;
  authenticated: boolean;
  roles: UserRole[];
  /** Highest role: ADMIN > TEACHER > STUDENT. */
  primaryRole: UserRole | null;
  username: string | null;
  email: string | null;
  displayName: string | null;
  hasRole: (...roles: UserRole[]) => boolean;
  login: (redirectPath?: string) => void;
  register: () => void;
  logout: () => void;
  accountConsole: () => void;
  /** Forces a token refresh (e.g. after an admin granted a new role). */
  refreshRoles: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export function primaryRoleOf(roles: UserRole[]): UserRole | null {
  if (roles.includes('ADMIN')) return 'ADMIN';
  if (roles.includes('TEACHER')) return 'TEACHER';
  if (roles.includes('STUDENT')) return 'STUDENT';
  return null;
}

export function homePathFor(role: UserRole | null): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'TEACHER':
      return '/teacher';
    case 'STUDENT':
      return '/student';
    default:
      return '/';
  }
}
