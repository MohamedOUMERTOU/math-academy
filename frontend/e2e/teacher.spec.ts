import { expect, snap, test, visit } from './fixtures';

test.describe('espace enseignant', () => {
  test('tableau de bord, programmes, chapitre et espace de travail', async ({ page }) => {
    await visit(page, '/teacher', 'Espace enseignant');
    await snap(page, 'enseignant-tableau-de-bord');

    // a teacher also sees the student menu: take the teacher's « Mes programmes »
    await page.getByRole('navigation', { name: 'Espace' }).locator('a[href="/teacher/lessons"]').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Mes programmes' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Semestre 1' }).first()).toBeVisible();
    await snap(page, 'enseignant-programmes');

    // a chapter: lessons, quizzes, exercises, series and tips in tabs
    await page.locator('main a[href^="/teacher/chapters/"]').first().click();
    await expect(page).toHaveURL(/\/teacher\/chapters\/\d+$/);
    await expect(page.getByRole('tab', { name: /Astuces/ })).toBeVisible();
    await snap(page, 'enseignant-chapitre');

    await page.locator('a[href^="/teacher/lessons/"]').first().click();
    await expect(page).toHaveURL(/\/teacher\/lessons\/\d+$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await snap(page, 'enseignant-espace-lecon');
  });

  test('examens nationaux : la fenêtre « Nouvel examen » (shadcn Dialog)', async ({ page }) => {
    await visit(page, '/teacher/exams', 'Examens et contrôles');
    await snap(page, 'enseignant-examens');

    await page.getByRole('button', { name: 'Nouvel examen' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nouvel examen' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('combobox').first()).toBeVisible();
    await snap(page, 'enseignant-nouvel-examen');

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await page.getByRole('button', { name: 'Nouvel examen' }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Annuler' }).click();
    await expect(dialog).toBeHidden();
  });

  test('corrections', async ({ page }) => {
    await visit(page, '/teacher/corrections', 'Corrections');
  });
});
