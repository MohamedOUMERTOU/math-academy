import { useEffect } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { homePathFor, useAuth } from '@/auth/AuthContext';
import { FullPageSpinner } from '@/components/ui/Spinner';

/** /login — opens the Keycloak hosted login page. */
export function LoginPage() {
  const { authenticated, primaryRole, login } = useAuth();
  const [params] = useSearchParams();
  const redirect = params.get('redirect') ?? undefined;
  useEffect(() => {
    if (!authenticated) login(redirect);
  }, [authenticated, login, redirect]);
  if (authenticated) return <Navigate to={redirect ?? homePathFor(primaryRole)} replace />;
  return <FullPageSpinner label="Redirection vers la connexion…" />;
}

/** /register — opens the Keycloak hosted registration page (students get the STUDENT role automatically). */
export function RegisterPage() {
  const { authenticated, primaryRole, register } = useAuth();
  useEffect(() => {
    if (!authenticated) register();
  }, [authenticated, register]);
  if (authenticated) return <Navigate to={homePathFor(primaryRole)} replace />;
  return <FullPageSpinner label="Ouverture de l’inscription…" />;
}

/** /dashboard — sends each user to the dashboard of their highest role. */
export function DashboardRedirect() {
  const { primaryRole } = useAuth();
  return <Navigate to={homePathFor(primaryRole)} replace />;
}
