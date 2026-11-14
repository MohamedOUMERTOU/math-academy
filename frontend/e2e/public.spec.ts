import { expect, snap, test, visit } from './fixtures';

test.describe('site public', () => {
  test('accueil, niveaux et catalogue filtré', async ({ page }) => {
    await visit(page, '/', /Les maths/);
    await snap(page, 'accueil');

    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Niveaux' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Niveaux et filières' })).toBeVisible();
    await snap(page, 'niveaux');

    await page.getByRole('link', { name: 'Sciences économiques', exact: true }).first().click();
    await expect(page).toHaveURL(/level=SECOND_BAC/);
    await expect(page).toHaveURL(/stream=SCIENCES_ECONOMIQUES/);
    await expect(page.getByRole('heading', { name: /2ème Bac Sciences économiques/ })).toBeVisible();

    // shadcn NativeSelect: changing the level resets the URL filter
    await page.getByRole('combobox').first().selectOption('MIDDLE_SCHOOL');
    await expect(page).toHaveURL(/level=MIDDLE_SCHOOL/);
    await expect(page.getByRole('heading', { name: /collège/i }).first()).toBeVisible();
    await snap(page, 'catalogue-college');
  });

  test('page programme : onglets Programme / Examens nationaux', async ({ page }) => {
    await page.goto('/curricula?level=SECOND_BAC&stream=SCIENCES_ECONOMIQUES');
    await page.getByRole('heading', { name: /2ème Bac Sciences économiques/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: /2ème Bac Sciences économiques/ })).toBeVisible();

    const programme = page.getByRole('tab', { name: 'Programme' });
    const examens = page.getByRole('tab', { name: /Examens nationaux/ });
    await expect(programme).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel')).toContainText('Limites');

    // Radix Tabs: keyboard navigation with the arrow keys
    await programme.focus();
    await page.keyboard.press('ArrowRight');
    await expect(examens).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel')).toContainText(/Examen|Aucun/);
    await snap(page, 'programme-examens');
  });

  test('formulaire de contact : erreurs de validation en français', async ({ page }) => {
    await visit(page, '/contact', 'Contactez-nous');
    await page.getByRole('button', { name: /Envoyer/ }).click();
    await expect(page.getByRole('alert').first()).toBeVisible();
  });

  test('page inconnue', async ({ page }) => {
    await visit(page, '/nimporte-quoi', 'Cette page n’existe pas');
  });
});
