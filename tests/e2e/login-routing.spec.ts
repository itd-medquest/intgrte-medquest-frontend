import { expect, test, type Page } from '@playwright/test';
import { workspaceRoutingApi } from '../helpers/workspace-routing-api';

async function login(page: Page) {
  await page.getByLabel('Email', { exact: true }).fill('routing@example.test');
  await page.getByLabel('Password', { exact: true }).fill('Synthetic-login-password-123!');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
}

for (const path of ['/', '/login', '/easyrecap/dashboard'])
  test(`signed-out entry at ${path} uses the standalone /login URL`, async ({ page }) => {
    const f = await workspaceRoutingApi(page, { signedIn: false });
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('form', { name: 'Masuk ke intgrte', exact: true })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Navigasi utama' })).toHaveCount(0);
    expect(f.reads.some((path) => ['/dashboard', '/branches', '/imports'].includes(path))).toBe(false);
    await page.reload();
    await expect(page).toHaveURL(/\/login$/);
    await login(page);
    await expect(page).toHaveURL(/\/easyrecap\/dashboard$/);
    await expect(page.getByRole('heading', { name: /^Selamat / })).toBeVisible();
    expect(f.errors).toEqual([]);
  });

test('login returns to the requested Command page after refresh', async ({ page }) => {
  const f = await workspaceRoutingApi(page, { signedIn: false });
  await page.goto('/command/account');
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.reload();
  await login(page);
  await expect(page).toHaveURL(/\/command\/account$/);
  await expect(page.getByRole('heading', { name: 'Profil dan keamanan akun Anda.', exact: true })).toBeVisible();
  expect(f.reads).not.toContain('/dashboard');
  expect(f.errors).toEqual([]);
});

test('an existing session skips the login form', async ({ page }) => {
  const f = await workspaceRoutingApi(page);
  await page.goto('/login');
  await expect(page).toHaveURL(/\/easyrecap\/dashboard$/);
  await expect(page.getByRole('heading', { name: /^Selamat / })).toBeVisible();
  await expect(page.getByRole('form', { name: 'Masuk ke intgrte', exact: true })).toHaveCount(0);
  expect(f.writes).toEqual([]);
});

test('logout opens /login without retaining an unintended destination', async ({ page }) => {
  const f = await workspaceRoutingApi(page);
  await page.goto('/easyrecap/dashboard');
  await page.getByRole('button', { name: 'Pilih modul: Easy Recap', exact: true }).click();
  await page.getByRole('menuitemradio', { name: /Command/ }).click();
  await expect(page).toHaveURL(/\/command\/dashboard$/);
  await page.getByRole('button', { name: 'Menu profil Routing User', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Logout', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('form', { name: 'Masuk ke intgrte', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('form', { name: 'Masuk ke intgrte', exact: true })).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
  await login(page);
  await expect(page).toHaveURL(/\/easyrecap\/dashboard$/);
  expect(f.errors).toEqual([]);
});

test('an expired session returns to /login and preserves the current page for reauthentication', async ({ page }) => {
  const f = await workspaceRoutingApi(page);
  await page.goto('/command/account');
  await expect(page.getByRole('heading', { name: 'Profil dan keamanan akun Anda.', exact: true })).toBeVisible();
  f.state.signedIn = false;
  await page.evaluate(() => window.dispatchEvent(new Event('imp:session-expired')));
  await expect(page).toHaveURL(/\/login\?next=.*reason=session-expired/);
  await expect(page.getByRole('alert').filter({ hasText: 'Sesi Anda berakhir' })).toBeVisible();
  await login(page);
  await expect(page).toHaveURL(/\/command\/account$/);
  await expect(page.getByRole('heading', { name: 'Profil dan keamanan akun Anda.', exact: true })).toBeVisible();
  expect(f.errors).toEqual([]);
});

test('return-to links preserve receipt IDs, query parameters and fragments', async ({ page }) => {
  await workspaceRoutingApi(page, { signedIn: false, role: 'finance' });
  const destination = '/easyrecap/penerimaan-penjualan/route-receipt?from=history#payment';
  await page.goto(destination);
  await expect(page).toHaveURL(/\/login\?next=/);
  await login(page);
  await expect(page).toHaveURL((url) => url.pathname + url.search + url.hash === destination);
  await expect(page.getByRole('textbox', { name: 'Referensi pembayaran', exact: true })).toHaveValue('REFERENCE-ROUTING');
});

test('return-to links respect role restrictions before loading protected features', async ({ page }) => {
  const f = await workspaceRoutingApi(page, { signedIn: false, role: 'finance' });
  await page.goto('/command/audit-log');
  await expect(page).toHaveURL(/\/login\?next=/);
  await login(page);
  await expect(page).toHaveURL(/\/command\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Dashboard eksekutif', exact: true })).toBeVisible();
  expect(f.reads).not.toContain('/audit');
  expect(f.errors).toEqual([]);
});

for (const destination of [
  'https://example.test',
  '//example.test/easyrecap/dashboard',
  '/\\example.test/easyrecap/dashboard',
  'javascript:alert(1)',
  '/login',
  '/command/faktur-penjualan',
  '/easyrecap/dashboard/unknown',
])
  test(`an invalid login destination is ignored: ${destination}`, async ({ page }) => {
    const f = await workspaceRoutingApi(page);
    await page.goto(`/login?next=${encodeURIComponent(destination)}`);
    await expect(page).toHaveURL(/\/easyrecap\/dashboard$/);
    await expect(page.getByRole('heading', { name: /^Selamat / })).toBeVisible();
    expect(f.errors).toEqual([]);
  });

test('a failed login keeps the standalone URL and the existing error feedback', async ({ page }) => {
  await workspaceRoutingApi(page, { signedIn: false });
  await page.route('**/api/auth/sign-in/email', (route) => route.fulfill({
    status: 401,
    json: { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid credentials' },
  }));
  await page.goto('/login');
  await login(page);
  await expect(page.getByRole('form', { name: 'Masuk ke intgrte' }).getByRole('alert')).toContainText('Email atau password tidak sesuai');
  await expect(page).toHaveURL(/\/login$/);
});

test('a session check failure retains retry feedback on /login', async ({ page }) => {
  const f = await workspaceRoutingApi(page, { signedIn: false });
  let unavailable = true;
  await page.route('**/api/auth/get-session**', (route) => route.fulfill(unavailable
    ? { status: 503, json: { message: 'Unavailable' } }
    : { json: null }));
  await page.goto('/login');
  await expect(page.getByRole('alert').filter({ hasText: 'Backend tidak dapat dihubungi' })).toBeVisible();
  unavailable = false;
  await page.getByRole('button', { name: 'Coba lagi', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Backend tidak dapat dihubungi' })).toHaveCount(0);
  await expect(page.getByRole('form', { name: 'Masuk ke intgrte', exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  expect(f.reads).not.toContain('/dashboard');
});
