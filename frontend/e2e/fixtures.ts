import { test as base, expect, type Page } from '@playwright/test';

/**
 * `page` fixture that fails the test on any uncaught exception or console.error
 * (React errors, Radix accessibility errors such as a dialog without a title…).
 * Failed HTTP requests are logged by the browser as "Failed to load resource"; those are ignored
 * because some tests deliberately hit forbidden pages.
 */
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, use, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource')) errors.push(`console.error: ${msg.text()}`);
    });
    await use(page);
    if (errors.length) {
      await testInfo.attach('browser-errors', { body: errors.join('\n'), contentType: 'text/plain' });
    }
    expect(errors, 'erreurs JavaScript dans le navigateur').toEqual([]);
  },
});

export { expect };

/** Opens a page of the app and waits until its main heading is visible. */
export async function visit(page: Page, path: string, heading: string | RegExp) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
}

/** Full-page screenshot stored with the test results (handy to review the UI after a change). */
export async function snap(page: Page, name: string) {
  await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true });
}

/** The page must not scroll sideways (a wide table or card has to scroll inside its own box). */
export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'débordement horizontal de la page (px)').toBeLessThanOrEqual(1);
}
