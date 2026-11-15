import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { keycloak, initKeycloak, tokenRoles } from './keycloak';
import { AuthContext, primaryRoleOf, type AuthState } from './AuthContext';
import type { UserRole } from '@/types';
import { FullPageSpinner } from '@/components/ui/Spinner';
import { Button } from '@/components/ui/button';
import i18n from '@/i18n';

/** Bootstraps keycloak-js and exposes authentication state to the app. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialized, setInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0); // bumps when the token changes

  useEffect(() => {
    keycloak.onAuthSuccess = () => setVersion((v) => v + 1);
    keycloak.onAuthRefreshSuccess = () => setVersion((v) => v + 1);
    keycloak.onAuthLogout = () => setVersion((v) => v + 1);
    keycloak.onTokenExpired = () => {
      keycloak.updateToken(30).catch(() => setVersion((v) => v + 1));
    };
    initKeycloak()
      .then(() => setInitialized(true))
      .catch(() => setError('app.authUnreachable'));
  }, []);

  const login = useCallback((redirectPath?: string) => {
    const redirectUri = redirectPath ? `${window.location.origin}${redirectPath}` : `${window.location.origin}/dashboard`;
    void keycloak.login({ redirectUri });
  }, []);

  const register = useCallback(() => {
    void keycloak.register({ redirectUri: `${window.location.origin}/dashboard` });
  }, []);

  const logout = useCallback(() => {
    void keycloak.logout({ redirectUri: window.location.origin });
  }, []);

  const accountConsole = useCallback(() => {
    void keycloak.accountManagement();
  }, []);

  const refreshRoles = useCallback(async () => {
    await keycloak.updateToken(-1);
    setVersion((v) => v + 1);
  }, []);

  const value = useMemo<AuthState>(() => {
    const roles = initialized && keycloak.authenticated ? tokenRoles() : [];
    const t = keycloak.tokenParsed as Record<string, unknown> | undefined;
    const str = (k: string) => (typeof t?.[k] === 'string' ? (t[k] as string) : null);
    return {
      initialized,
      authenticated: initialized && !!keycloak.authenticated,
      roles,
      primaryRole: primaryRoleOf(roles),
      username: str('preferred_username'),
      email: str('email'),
      displayName: str('name') ?? str('preferred_username'),
      hasRole: (...wanted: UserRole[]) => wanted.some((r) => roles.includes(r)),
      login,
      register,
      logout,
      accountConsole,
      refreshRoles,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialized, version, login, register, logout, accountConsole, refreshRoles]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-8 shadow-sm">
          <h1 className="font-display text-xl font-bold text-slate-900">{i18n.t('app.unavailableTitle')}</h1>
          <p className="mt-2 text-slate-600">{i18n.t('app.authUnreachable')}</p>
          <Button className="mt-6" onClick={() => window.location.reload()}>
            {i18n.t('buttons.retry')}
          </Button>
        </div>
      </div>
    );
  }
  if (!initialized) return <FullPageSpinner label={i18n.t('app.loading')} />;
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
