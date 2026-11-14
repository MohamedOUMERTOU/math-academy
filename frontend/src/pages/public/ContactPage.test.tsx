import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@/services/publicApi', () => ({ publicApi: { contact: vi.fn() } }));
import { publicApi } from '@/services/publicApi';
import { ContactPage } from './ContactPage';
import { renderWithProviders } from '@/test/renderWithProviders';

describe('ContactPage', () => {
  beforeEach(() => vi.mocked(publicApi.contact).mockReset());

  it('shows validation errors and does not call the API', async () => {
    renderWithProviders(<ContactPage />);
    await userEvent.type(screen.getByLabelText('E-mail'), 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer le message' }));
    expect(await screen.findByText('Veuillez saisir votre nom')).toBeInTheDocument();
    expect(screen.getByText('Veuillez saisir un e-mail valide')).toBeInTheDocument();
    expect(publicApi.contact).not.toHaveBeenCalled();
  });

  it('submits a valid message', async () => {
    vi.mocked(publicApi.contact).mockResolvedValue({
      id: 1, name: 'Omar', email: 'omar@test.local', subject: 'Enrollment', message: 'Hello, I need information.', handled: false, createdAt: '',
    });
    renderWithProviders(<ContactPage />);
    await userEvent.type(screen.getByLabelText('Nom complet'), 'Omar');
    await userEvent.type(screen.getByLabelText('E-mail'), 'omar@test.local');
    await userEvent.type(screen.getByLabelText('Objet'), 'Enrollment');
    await userEvent.type(screen.getByLabelText('Message'), 'Hello, I need information.');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer le message' }));
    await waitFor(() => expect(publicApi.contact).toHaveBeenCalled());
    expect(vi.mocked(publicApi.contact).mock.calls[0][0]).toEqual({
      name: 'Omar', email: 'omar@test.local', subject: 'Enrollment', message: 'Hello, I need information.',
    });
    expect(await screen.findByText('Message envoyé')).toBeInTheDocument();
  });
});
