import { useEffect } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { homePathFor, useAuth } from '@/auth/AuthContext';
import { FullPageSpinner } from '@/components/ui/Spinner';
import { useTranslation } from 'react-i18next';

/** /login — opens the Keycloak hosted login page. */
export function LoginPage() {
  const { authenticated, primaryRole, login } = useAuth();
  const [params] = useSearchParams();
  const redirect = params.get('redirect') ?? undefined;
  const { t } = useTranslation();
  useEffect(() => {
    if (!authenticated) login(redirect);
  }, [authenticated, login, redirect]);
  if (authenticated) return <Navigate to={redirect ?? homePathFor(primaryRole)} replace />;
  return <FullPageSpinner label={t('app.redirectingToLogin')} />;
}

/** /register — opens the Keycloak hosted registration page (students get the STUDENT role automatically). */
export function RegisterPage() {
  const { authenticated, primaryRole, register } = useAuth();
  const { t } = useTranslation();
  useEffect(() => {
    if (!authenticated) register();
  }, [authenticated, register]);
  if (authenticated) return <Navigate to={homePathFor(primaryRole)} replace />;
  return <FullPageSpinner label={t('app.openingRegistration')} />;
}

/** /dashboard — sends each user to the dashboard of their highest role. */
export function DashboardRedirect() {
  const { primaryRole } = useAuth();
  return <Navigate to={homePathFor(primaryRole)} replace />;
}
