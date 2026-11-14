import { describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';

vi.mock('@/auth/keycloak', () => ({ getValidToken: vi.fn(async () => undefined) }));
import { errorMessage, httpStatus } from './api';

function axiosError(status: number, data: unknown): AxiosError {
  const response = { status, data, statusText: '', headers: {}, config: { headers: new AxiosHeaders() } } as AxiosResponse;
  return new AxiosError('failed', String(status), undefined, undefined, response);
}

describe('errorMessage', () => {
  it('uses the ProblemDetail detail', () => {
    expect(errorMessage(axiosError(409, { detail: 'You already have a subscription for this course' })))
      .toBe('You already have a subscription for this course');
  });

  it('lists field validation errors', () => {
    expect(errorMessage(axiosError(400, { detail: 'invalid', errors: { title: 'must not be blank' } })))
      .toBe('title: must not be blank');
  });

  it('falls back to friendly messages', () => {
    expect(errorMessage(axiosError(403, {}))).toBe('Vous n’êtes pas autorisé à effectuer cette action.');
    expect(errorMessage(new Error('boom'), 'Fallback')).toBe('Fallback');
    expect(httpStatus(axiosError(404, {}))).toBe(404);
  });
});
