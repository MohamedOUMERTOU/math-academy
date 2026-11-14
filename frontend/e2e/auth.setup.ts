import { test as setup, expect } from '@playwright/test';

/** Demo accounts from keycloak/realm-math-academy.json. */
const ACCOUNTS = [
  { role: 'student', username: 'student', password: 'Student123!', home: /\/student$/ },
  { role: 'teacher', username: 'teacher', password: 'Teacher123!', home: /\/teacher$/ },
  { role: 'admin', username: 'admin', password: 'Admin123!', home: /\/admin$/ },
];

for (const account of ACCOUNTS) {
  setup(`connexion ${account.role}`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('banner').getByRole('button', { name: 'Se connecter' }).click();

    // Keycloak login page (French theme)
    await expect(page).toHaveURL(/\/realms\/math-academy\/protocol\/openid-connect\/auth/);
    await page.locator('#username').fill(account.username);
    await page.locator('#password').fill(account.password);
    await page.locator('#kc-login').click();

    await expect(page).toHaveURL(account.home);
    // Keycloak SSO cookies are saved; the app logs in again silently (check-sso) in each test.
    await page.context().storageState({ path: `e2e/.auth/${account.role}.json` });
  });
}
