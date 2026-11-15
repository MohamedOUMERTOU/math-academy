import { useEffect, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import type { UserRole } from '@/types';
import { FullPageSpinner } from '@/components/ui/Spinner';
import { useTranslation } from 'react-i18next';

interface Props {
  /** Any of these roles grants access. Empty = any authenticated user. */
  roles?: UserRole[];
  children: ReactNode;
}

/**
 * Route guard. Redirects anonymous users to Keycloak and shows /unauthorized for missing roles.
 * UX only: the Spring Boot API enforces every permission independently.
 */
export function RequireRole({ roles = [], children }: Props) {
  const { authenticated, hasRole, login } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();

  useEffect(() => {
    if (!authenticated) login(location.pathname + location.search);
  }, [authenticated, login, location.pathname, location.search]);

  if (!authenticated) return <FullPageSpinner label={t('app.redirectingToLogin')} />;
  if (roles.length > 0 && !hasRole(...roles)) return <Navigate to="/unauthorized" replace />;
  return <>{children}</>;
}
