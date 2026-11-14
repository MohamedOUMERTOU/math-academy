import Keycloak from 'keycloak-js';
import type { UserRole } from '@/types';

/** Single Keycloak instance for the whole app (Authorization Code + PKCE, public client). */
export const keycloak = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL || 'http://localhost:8080',
  realm: import.meta.env.VITE_KEYCLOAK_REALM || 'math-academy',
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID || 'math-academy-frontend',
});

let initPromise: Promise<boolean> | null = null;

/** Initialise once (React StrictMode mounts effects twice in development). */
export function initKeycloak(): Promise<boolean> {
  initPromise ??= keycloak.init({
    onLoad: 'check-sso',
    pkceMethod: 'S256',
    silentCheckSsoRedirectUri: `${window.location.origin}/silent-check-sso.html`,
    checkLoginIframe: false,
  });
  return initPromise;
}

const ACADEMY_ROLES: UserRole[] = ['ADMIN', 'TEACHER', 'STUDENT'];

/** Academy roles found in the access token (realm_access.roles). Cosmetic only — the API enforces access. */
export function tokenRoles(): UserRole[] {
  const roles = (keycloak.tokenParsed?.realm_access?.roles ?? []).map((r) => r.toUpperCase());
  return ACADEMY_ROLES.filter((r) => roles.includes(r));
}

/** Returns a valid access token, refreshing it when it expires within 30 s. */
export async function getValidToken(): Promise<string | undefined> {
  if (!keycloak.authenticated) return undefined;
  try {
    await keycloak.updateToken(30);
  } catch {
    await keycloak.login({ redirectUri: window.location.href });
    return undefined;
  }
  return keycloak.token;
}
