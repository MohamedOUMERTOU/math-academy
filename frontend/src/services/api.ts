import axios, { AxiosError } from 'axios';
import { getValidToken } from '@/auth/keycloak';
import type { ProblemDetail } from '@/types';
import i18n from '@/i18n';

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

/**
 * Human-readable message from an API error (RFC 7807 ProblemDetail).
 * The API writes its messages in French: they are shown as they are in the French interface; in English and Arabic
 * the message is chosen from the HTTP status so the interface stays in one language.
 */
export function errorMessage(error: unknown, fallback?: string): string {
  const t = (key: string) => i18n.t(key as never, { ns: 'common' }) as string;
  const generic = fallback ?? t('messages.somethingWentWrong');
  if (error instanceof AxiosError) {
    const problem = error.response?.data as ProblemDetail | undefined;
    const status = error.response?.status;
    if (!error.response) return t('messages.networkError');
    if (i18n.resolvedLanguage !== 'fr') {
      if (status === 401) return t('messages.sessionExpired');
      if (status === 403) return t('messages.unauthorized');
      if (status === 404) return t('messages.notFound');
      if (status === 409) return t('messages.conflict');
      if (status === 400 || status === 422) return t('messages.invalidRequest');
      return generic;
    }
    if (problem?.errors && Object.keys(problem.errors).length > 0) {
      return Object.entries(problem.errors)
        .map(([field, msg]) => `${field}: ${msg}`)
        .join(' · ');
    }
    if (problem?.detail) return problem.detail;
    if (status === 401) return t('messages.sessionExpired');
    if (status === 403) return t('messages.unauthorized');
  }
  return generic;
}

export function httpStatus(error: unknown): number | undefined {
  return error instanceof AxiosError ? error.response?.status : undefined;
}
