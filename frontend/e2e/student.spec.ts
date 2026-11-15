import { expect, expectNoHorizontalOverflow, snap, test, visit } from './fixtures';

test.describe('espace élève', () => {
  test('tableau de bord, programmes et leçon', async ({ page }) => {
    await visit(page, '/student', /Bonjour Sara/);
    // The activity feed is built by the API: it must be French too
    await expect(page.getByRole('main')).not.toContainText(/Completed|Enrollment in|Opened lesson|Status:/);
    await expectNoHorizontalOverflow(page);
    await snap(page, 'eleve-tableau-de-bord');

    await page.getByRole('navigation', { name: 'Espace' }).getByRole('link', { name: 'Mes programmes' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Mes programmes' })).toBeVisible();
    await snap(page, 'eleve-programmes');

    // The demo student is ACTIVE in the collège curriculum
    await page.getByRole('link', { name: 'Ouvrir' }).first().click();
    await expect(page).toHaveURL(/\/student\/curricula\/\d+/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await snap(page, 'eleve-programme');

    // Open a lesson from the outline (works whether the programme is started, in progress or finished)
    await page.locator('main a[href^="/student/lessons/"]').first().click();
    await expect(page).toHaveURL(/\/student\/lessons\/\d+/);
    await expect(page.locator('.katex').first()).toBeVisible(); // formulas rendered by KaTeX
    await snap(page, 'eleve-lecon');
  });

  test('résultats, notifications et profil', async ({ page }) => {
    await visit(page, '/student/results', 'Mes résultats');
    await visit(page, '/notifications', /Notifications/);
    await visit(page, '/profile', 'Mon profil');
  });

  test("un élève n'accède pas à l'espace admin", async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByRole('heading', { level: 1, name: 'Accès restreint' })).toBeVisible();
  });
});
