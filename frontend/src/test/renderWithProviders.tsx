import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { vi } from 'vitest';
import { AuthContext, primaryRoleOf, type AuthState } from '@/auth/AuthContext';
import { ToastProvider } from '@/components/ui/Toast';
import type { UserRole } from '@/types';

export function fakeAuth(roles: UserRole[] = [], overrides: Partial<AuthState> = {}): AuthState {
  return {
    initialized: true,
    authenticated: roles.length > 0,
    roles,
    primaryRole: primaryRoleOf(roles),
    username: roles.length ? 'sara' : null,
    email: roles.length ? 'sara@test.local' : null,
    displayName: roles.length ? 'Sara Alaoui' : null,
    hasRole: (...wanted) => wanted.some((r) => roles.includes(r)),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    accountConsole: vi.fn(),
    refreshRoles: vi.fn(async () => {}),
    ...overrides,
  };
}

interface Options {
  auth?: AuthState;
  route?: string;
  path?: string;
}

/** Renders a component with router, React Query, toasts and a fake auth context. */
export function renderWithProviders(ui: ReactElement, { auth = fakeAuth(), route = '/', path = '*' }: Options = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return {
    auth,
    ...render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={auth}>
          <ToastProvider>
            <MemoryRouter initialEntries={[route]}>
              <Routes>
                <Route path={path} element={ui} />
                <Route path="/unauthorized" element={<p>unauthorized page</p>} />
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </AuthContext.Provider>
      </QueryClientProvider>,
    ),
  };
}
