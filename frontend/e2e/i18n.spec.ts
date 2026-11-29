import type { Page } from '@playwright/test';
import { expect, expectNoHorizontalOverflow, snap, test } from './fixtures';

const html = (page: Page) => page.locator('html');

async function chooseLanguage(page: Page, name: 'Français' | 'English' | 'العربية') {
  await page.getByRole('button', { name: /Choisir la langue|Choose language|اختيار اللغة/ }).first().click();
  await page.getByRole('menuitemradio', { name }).click();
}

/** Opens the app already in a language, as a returning visitor would (choice stored in localStorage). */
async function startIn(page: Page, lang: 'fr' | 'en' | 'ar') {
  // runs in every frame: the browser's PDF viewer (course PDF opened on the lesson page) has no localStorage
  await page.addInitScript((l) => window.localStorage?.setItem('mathacademy.language', l), lang);
}

test.describe('langues : site public', () => {
  test('français par défaut, puis anglais et arabe sans rechargement', async ({ page }) => {
    await page.goto('/');
    await expect(html(page)).toHaveAttribute('lang', 'fr');
    await expect(html(page)).toHaveAttribute('dir', 'ltr');
    await expect(page.getByRole('button', { name: 'Se connecter' })).toBeVisible();

    // a marker that a full reload would erase
    await page.evaluate(() => { (window as unknown as { marker: number }).marker = 1; });

    await chooseLanguage(page, 'English');
    await expect(html(page)).toHaveAttribute('lang', 'en');
    await expect(html(page)).toHaveAttribute('dir', 'ltr');
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('finally clear');

    await chooseLanguage(page, 'العربية');
    await expect(html(page)).toHaveAttribute('lang', 'ar');
    await expect(html(page)).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('button', { name: 'تسجيل الدخول' })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(1);
    await snap(page, 'accueil-ar');
  });

  test('la langue est gardée après navigation et après rechargement', async ({ page }) => {
    await page.goto('/');
    await chooseLanguage(page, 'العربية');

    await page.getByRole('navigation', { name: 'التنقل الرئيسي' }).getByRole('link', { name: 'المستويات' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'المستويات والشعب' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'الثانية باكالوريا' })).toBeVisible();

    await page.reload();
    await expect(html(page)).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { level: 1, name: 'المستويات والشعب' })).toBeVisible();
    expect(await page.evaluate(() => window.localStorage.getItem('mathacademy.language'))).toBe('ar');
    await snap(page, 'niveaux-ar');

    await chooseLanguage(page, 'Français');
    await expect(html(page)).toHaveAttribute('dir', 'ltr');
    await expect(page.getByRole('heading', { level: 1, name: 'Niveaux et filières' })).toBeVisible();
  });

  test('catalogue et formulaire de contact en anglais (libellés et validation)', async ({ page }) => {
    await startIn(page, 'en');
    await page.goto('/curricula?level=SECOND_BAC');
    await expect(page.getByRole('heading', { level: 1, name: '2nd year Bac' })).toBeVisible();
    await expect(page.getByPlaceholder('Search for a programme')).toBeVisible();
    await expect(page.getByRole('option', { name: 'All streams' })).toBeAttached();

    await page.goto('/contact');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText('Please enter your name')).toBeVisible();
    await expect(page.getByText('Please enter a valid email')).toBeVisible();
  });

  test('arabe sur téléphone : menu à droite, pas de défilement horizontal', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await startIn(page, 'ar');
    await page.goto('/');
    await page.getByRole('button', { name: 'فتح القائمة' }).click();
    const menu = page.getByRole('dialog', { name: 'القائمة' });
    await expect(menu).toBeVisible();
    const box = await menu.boundingBox();
    expect(box!.x).toBeLessThan(5); // the "end" side is on the left in RTL
    await snap(page, 'menu-mobile-ar');
    await page.keyboard.press('Escape');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe('langues : espaces connectés', () => {
  test.describe('élève en arabe', () => {
    test.use({ storageState: 'e2e/.auth/student.json' });
    test('tableau de bord et leçon, formules de gauche à droite', async ({ page }) => {
      await startIn(page, 'ar');
      await page.goto('/student');
      await expect(page.getByRole('heading', { level: 1, name: /مرحبًا Sara/ })).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'الفضاء' }).getByRole('link', { name: 'برامجي' })).toBeVisible();
      await expect(page.getByRole('main')).not.toContainText(/Mes apprentissages|Leçon lue|Inscription à/);
      // the sidebar sits on the right
      const sidebar = await page.locator('aside').first().boundingBox();
      expect(sidebar!.x).toBeGreaterThan(600);
      await expectNoHorizontalOverflow(page);
      await snap(page, 'eleve-tableau-de-bord-ar');

      await page.getByRole('navigation', { name: 'الفضاء' }).getByRole('link', { name: 'برامجي' }).click();
      await page.getByRole('link', { name: 'فتح' }).first().click();
      await page.locator('main a[href^="/student/lessons/"]').first().click();
      const formula = page.locator('.katex').first();
      await expect(formula).toBeVisible();
      expect(await formula.evaluate((el) => getComputedStyle(el).direction)).toBe('ltr');
      await snap(page, 'eleve-lecon-ar');
    });
  });

  test.describe('enseignant en anglais', () => {
    test.use({ storageState: 'e2e/.auth/teacher.json' });
    test('leçons, examens et fenêtre « New exam »', async ({ page }) => {
      await startIn(page, 'en');
      await page.goto('/teacher/lessons');
      await expect(page.getByRole('heading', { level: 1, name: 'My programmes' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Semester 1' }).first()).toBeVisible();
      await page.goto('/teacher/exams');
      await page.getByRole('button', { name: 'New exam' }).click();
      const dialog = page.getByRole('dialog', { name: 'New exam' });
      await expect(dialog.getByText('Video solution link (optional)')).toBeVisible();
      await dialog.getByRole('button', { name: 'Cancel' }).click();
      await expect(dialog).toBeHidden();
    });
  });

  test.describe('admin en arabe', () => {
    test.use({ storageState: 'e2e/.auth/admin.json' });
    test('pages admin, onglets et confirmation annulée', async ({ page }) => {
      await startIn(page, 'ar');
      const pages: [string, string][] = [
        ['/admin', 'نظرة عامة'], ['/admin/curricula', 'البرامج'], ['/admin/reviews', 'المصادقات'],
        ['/admin/enrollments', 'التسجيلات'], ['/admin/settings', 'الإعدادات'], ['/admin/audit', 'سجل التدقيق'],
        ['/admin/messages', 'رسائل الاتصال'],
      ];
      for (const [path, heading] of pages) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      }
      await snap(page, 'admin-messages-ar');

      await page.goto('/admin/users');
      await page.getByRole('tab', { name: /طلبات الأدوار/ }).click();
      await expect(page).toHaveURL(/tab=requests/);
      await page.getByRole('tab', { name: 'كل المستخدمين' }).click();
      await page.getByRole('button', { name: 'إيقاف' }).first().click();
      const confirm = page.getByRole('alertdialog', { name: 'إيقاف هذا الحساب؟' });
      await expect(confirm).toBeVisible();
      await snap(page, 'admin-confirmation-ar');
      await confirm.getByRole('button', { name: 'إلغاء' }).click();
      await expect(confirm).toBeHidden();
    });
  });
});
