import { expect, snap, test, visit } from './fixtures';

test.describe('espace admin', () => {
  test('toutes les pages admin se chargent', async ({ page }) => {
    const pages: [string, string, string][] = [
      ['/admin', 'Vue d’ensemble', 'admin-vue-ensemble'],
      ['/admin/curricula', 'Programmes', 'admin-programmes'],
      ['/admin/reviews', 'Validations', 'admin-validations'],
      ['/admin/enrollments', 'Inscriptions', 'admin-inscriptions'],
      ['/admin/settings', 'Paramètres', 'admin-parametres'],
      ['/admin/audit', 'Journal d’audit', 'admin-audit'],
      ['/admin/messages', 'Messages de contact', 'admin-messages'],
    ];
    for (const [path, heading, shot] of pages) {
      await visit(page, path, heading);
      await snap(page, shot);
    }
  });

  test('utilisateurs : onglets et confirmation (AlertDialog) annulée', async ({ page }) => {
    await visit(page, '/admin/users', 'Utilisateurs');
    await snap(page, 'admin-utilisateurs');

    await page.getByRole('tab', { name: /Demandes de rôle/ }).click();
    await expect(page).toHaveURL(/tab=requests/);
    await page.getByRole('tab', { name: 'Tous les utilisateurs' }).click();
    await expect(page).not.toHaveURL(/tab=requests/);

    // Opens the confirmation then cancels it: no account is changed.
    await page.getByRole('button', { name: 'Suspendre' }).first().click();
    const confirm = page.getByRole('alertdialog', { name: 'Suspendre ce compte ?' });
    await expect(confirm).toBeVisible();
    await snap(page, 'admin-confirmation');
    await confirm.getByRole('button', { name: 'Annuler' }).click();
    await expect(confirm).toBeHidden();
  });

  test('programmes : la fenêtre « Nouveau programme » propose les niveaux marocains', async ({ page }) => {
    await visit(page, '/admin/curricula', 'Programmes');
    await page.getByRole('button', { name: 'Nouveau programme' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nouveau programme' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('option', { name: '2ème année Bac' })).toBeAttached();
    await snap(page, 'admin-nouveau-programme');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
});
