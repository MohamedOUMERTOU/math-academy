import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { keycloak, initKeycloak, tokenRoles } from './keycloak';
import { AuthContext, primaryRoleOf, type AuthState } from './AuthContext';
import type { UserRole } from '@/types';
import { FullPageSpinner } from '@/components/ui/Spinner';
import i18n from '@/i18n';

/** Bootstraps keycloak-js and exposes authentication state to the app. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialized, setInitialized] = useState(false);
  // the sign-in server could not be reached: the public pages still work, as for a visitor
  const [authUnavailable, setAuthUnavailable] = useState(false);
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
      .catch((e) => {
        console.error('Keycloak', e);
        setAuthUnavailable(true);
        setInitialized(true);
      });
  }, []);

  const login = useCallback((redirectPath?: string) => {
    if (authUnavailable) return window.alert(i18n.t('app.authUnreachable'));
    const redirectUri = redirectPath ? `${window.location.origin}${redirectPath}` : `${window.location.origin}/dashboard`;
    void keycloak.login({ redirectUri });
  }, [authUnavailable]);

  const register = useCallback(() => {
    if (authUnavailable) return window.alert(i18n.t('app.authUnreachable'));
    void keycloak.register({ redirectUri: `${window.location.origin}/dashboard` });
  }, [authUnavailable]);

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
    const roles = initialized && !authUnavailable && keycloak.authenticated ? tokenRoles() : [];
    const t = keycloak.tokenParsed as Record<string, unknown> | undefined;
    const str = (k: string) => (typeof t?.[k] === 'string' ? (t[k] as string) : null);
    return {
      initialized,
      authenticated: initialized && !authUnavailable && !!keycloak.authenticated,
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
  }, [initialized, authUnavailable, version, login, register, logout, accountConsole, refreshRoles]);

  if (!initialized) return <FullPageSpinner label={i18n.t('app.loading')} />;
  return (
    <AuthContext.Provider value={value}>
      {authUnavailable && (
        <div role="status" className="bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
          {i18n.t('app.authUnreachable')}
        </div>
      )}
      {children}
    </AuthContext.Provider>
  );
}
