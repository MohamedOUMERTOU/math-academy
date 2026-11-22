import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import { LANGUAGE_STORAGE_KEY } from '@/i18n/languages';
import { LanguageSwitcher } from './LanguageSwitcher';

function Sample() {
  const { t } = useTranslation();
  return <p>{t('buttons.save')}</p>;
}

async function choose(name: string) {
  await userEvent.click(screen.getByRole('button', { name: /langue|language|اللغة/i }));
  await userEvent.click(await screen.findByRole('menuitemradio', { name }));
}

describe('LanguageSwitcher', () => {
  afterEach(() => i18n.changeLanguage('fr'));

  it('switches the interface to Arabic (RTL) and English without reloading, and remembers the choice', async () => {
    render(<><LanguageSwitcher /><Sample /></>);
    expect(screen.getByText('Enregistrer')).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'ltr');

    await choose('العربية');
    expect(screen.getByText('حفظ')).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('lang', 'ar');
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('ar');

    await choose('English');
    expect(screen.getByText('Save')).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('lang', 'en');
    expect(document.documentElement).toHaveAttribute('dir', 'ltr');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
  }, 20_000); // loads two languages and opens the menu twice: slow on a busy machine

  it('falls back to French for a key missing in another language', async () => {
    await i18n.changeLanguage('en');
    i18n.addResource('fr', 'common', 'test.onlyFrench', 'Seulement en français');
    expect(i18n.t('test.onlyFrench' as never)).toBe('Seulement en français');
  });
});
