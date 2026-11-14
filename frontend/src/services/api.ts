import axios, { AxiosError } from 'axios';
import { getValidToken } from '@/auth/keycloak';
import type { ProblemDetail } from '@/types';

/**
 * Axios instance used by every service. Adds a fresh Bearer token to each request.
 * Base URL is empty by default: the Vite dev proxy / Nginx forward /api to Spring Boot.
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  headers: { Accept: 'application/json' },
});

api.interceptors.request.use(async (config) => {
  const token = await getValidToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** Human-readable message from an API error (RFC 7807 ProblemDetail). */
export function errorMessage(error: unknown, fallback = 'Une erreur est survenue. Veuillez réessayer.'): string {
  if (error instanceof AxiosError) {
    const problem = error.response?.data as ProblemDetail | undefined;
    if (problem?.errors && Object.keys(problem.errors).length > 0) {
      return Object.entries(problem.errors)
        .map(([field, msg]) => `${field}: ${msg}`)
        .join(' · ');
    }
    if (problem?.detail) return problem.detail;
    if (error.response?.status === 401) return 'Votre session a expiré. Veuillez vous reconnecter.';
    if (error.response?.status === 403) return 'Vous n’êtes pas autorisé à effectuer cette action.';
    if (!error.response) return 'Impossible de joindre le serveur. Vérifiez votre connexion.';
  }
  return fallback;
}

export function httpStatus(error: unknown): number | undefined {
  return error instanceof AxiosError ? error.response?.status : undefined;
}
