import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { RequireRole } from './RequireRole';
import { fakeAuth, renderWithProviders } from '@/test/renderWithProviders';

describe('RequireRole', () => {
  it('redirects anonymous visitors to Keycloak login with the requested path', () => {
    const { auth } = renderWithProviders(<RequireRole roles={['STUDENT']}><p>secret</p></RequireRole>, {
      auth: fakeAuth([]),
      route: '/student',
    });
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(auth.login).toHaveBeenCalledWith('/student');
  });

  it('sends users without the role to /unauthorized', () => {
    renderWithProviders(<RequireRole roles={['ADMIN']}><p>admin area</p></RequireRole>, { auth: fakeAuth(['STUDENT']) });
    expect(screen.getByText('unauthorized page')).toBeInTheDocument();
  });

  it('renders the page when one of the roles matches', () => {
    renderWithProviders(<RequireRole roles={['TEACHER', 'ADMIN']}><p>teacher area</p></RequireRole>, { auth: fakeAuth(['ADMIN']) });
    expect(screen.getByText('teacher area')).toBeInTheDocument();
  });
});
