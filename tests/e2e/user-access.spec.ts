import { expect, test } from '@playwright/test';
import { workspaceRoutingApi } from '../helpers/workspace-routing-api';
import type { Actor } from '../../src/types';
import { roleAccess } from '../../src/lib/access';

for (const mobile of [false, true])
  test(`Super Admin customizes menu packages and saves access (${mobile ? 'mobile' : 'desktop'})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: mobile ? 390 : 1440, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const f = await workspaceRoutingApi(page);
    const target: Actor = {
      id: 'target-user',
      name: 'Custom Finance',
      email: 'custom@example.test',
      role: 'finance',
      active: true,
      accessVersion: 2,
      access: roleAccess('finance'),
    };
    const updates: unknown[] = [];
    await page.route('**/api/users', (route) => route.fulfill({ json: [f.actor, target] }));
    await page.route('**/api/users/target-user', async (route) => {
      updates.push(route.request().postDataJSON());
      await route.fulfill({ json: { ok: true } });
    });
    await page.goto('/easyrecap/user-management');
    await page.getByRole('button', { name: 'Edit pengguna Custom Finance', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit akses pengguna' });
    await expect(dialog.getByLabel('Faktur Penjualan', { exact: true })).toBeChecked();
    await dialog.getByLabel('Faktur Penjualan', { exact: true }).uncheck();
    await dialog.getByLabel('Settings', { exact: true }).first().check();
    await dialog.getByLabel('Command', { exact: true }).uncheck();
    await expect(dialog.getByLabel('Dashboard', { exact: true }).last()).toBeDisabled();
    await expect(dialog.getByLabel('User Management', { exact: true })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Simpan pengguna', exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(updates).toEqual([
      {
        role: 'finance',
        active: true,
        access: [{ workspace: 'recap', menus: ['dashboard', 'receipts', 'settings'] }],
        accessVersion: 2,
      },
    ]);
    for (const label of ['Director', 'Employee']) {
      await page.getByRole('button', { name: 'Edit pengguna Custom Finance', exact: true }).click();
      await dialog.getByRole('combobox').click();
      await page.getByRole('option', { name: label, exact: true }).click();
      await expect(dialog.getByLabel('Easy Recap', { exact: true })).not.toBeChecked();
      await expect(dialog.getByLabel('Command', { exact: true })).not.toBeChecked();
      await expect(dialog.getByLabel('User Management', { exact: true })).toHaveCount(0);
      await expect(dialog).toContainText('belum dapat membuka ruang kerja');
      await dialog.getByRole('button', { name: 'Simpan pengguna', exact: true }).click();
      await expect(dialog).toBeHidden();
      expect(updates.at(-1)).toEqual({ role: label.toLowerCase(), active: true, access: [], accessVersion: 2 });
    }
    await page.getByRole('button', { name: 'Edit pengguna Custom Finance', exact: true }).click();
    await dialog.getByRole('combobox').click();
    await page.getByRole('option', { name: 'Viewer', exact: true }).click();
    await expect(dialog.getByLabel('Faktur Penjualan', { exact: true })).not.toBeChecked();
    await expect(dialog.getByLabel('Dashboard', { exact: true }).first()).toBeChecked();
    await dialog.getByLabel('Easy Recap', { exact: true }).uncheck();
    await dialog.getByLabel('Command', { exact: true }).uncheck();
    await expect(dialog).toContainText('belum dapat membuka ruang kerja');
    await dialog.getByRole('button', { name: 'Gunakan paket role' }).click();
    await expect(dialog.getByLabel('Command', { exact: true })).toBeChecked();
    await page.screenshot({ path: `tmp/user-access-${mobile ? 'mobile' : 'desktop'}.png` });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    expect(f.errors).toEqual([]);
  });

test('failed access saves retain the form; SA grants remain protected', async ({ page }) => {
  const f = await workspaceRoutingApi(page);
  const target: Actor = {
    ...f.actor,
    id: 'other-admin',
    name: 'Other Admin',
    accessVersion: 1,
    access: roleAccess('super_admin'),
  };
  await page.route('**/api/users', (route) => route.fulfill({ json: [f.actor, target] }));
  await page.route('**/api/users/other-admin', (route) =>
    route.fulfill({
      status: 409,
      json: { error: 'Pengaturan akses sudah berubah. Muat ulang pengguna sebelum menyimpan.' },
    }),
  );
  await page.goto('/easyrecap/user-management');
  await expect(
    page.getByRole('button', { name: 'Edit pengguna Routing User', exact: true }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Edit pengguna Other Admin', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit akses pengguna' });
  await expect(dialog).toContainText('Super Admin memiliki akses penuh');
  await expect(dialog.getByLabel('Easy Recap', { exact: true })).toBeDisabled();
  await expect(dialog.getByLabel('User Management', { exact: true })).toBeChecked();
  await dialog.getByRole('button', { name: 'Simpan pengguna', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Pengaturan akses sudah berubah');
  await expect(dialog).toBeVisible();
});

test('a receipts-only Viewer sees only permitted menus, workspace and no invoice shortcuts', async ({
  page,
}) => {
  const f = await workspaceRoutingApi(page, { role: 'viewer' });
  f.actor.access = [{ workspace: 'recap', menus: ['receipts'] }];
  await page.goto('/login');
  await expect(page).toHaveURL(/\/easyrecap\/penerimaan-penjualan$/);
  await expect(
    page.getByRole('link', { name: 'Penerimaan Penjualan (Receipt)', exact: true }),
  ).toBeVisible();
  for (const name of [
    'Dashboard',
    'Faktur Penjualan (Invoices)',
    'User Management',
    'Settings',
    'Audit Log',
  ])
    await expect(page.getByRole('link', { name, exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Notifikasi', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Pilih modul: Easy Recap', exact: true }).click();
  await expect(page.getByRole('menuitemradio', { name: /Command/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.goto('/easyrecap/faktur-penjualan/route-batch');
  await expect(
    page.getByRole('heading', { name: 'Akses tidak diizinkan', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Kembali ke halaman yang dapat diakses' }).click();
  await expect(page).toHaveURL(/\/easyrecap\/penerimaan-penjualan$/);
  expect(f.reads.some((path) => /^\/(invoices|imports|dashboard)(\/|$)/.test(path))).toBe(false);
  expect(f.errors).toEqual([]);
});

test('Command-only login honors workspace grants and hides Easy Recap CTA', async ({ page }) => {
  const f = await workspaceRoutingApi(page, { role: 'finance' });
  f.actor.access = [{ workspace: 'command', menus: ['dashboard'] }];
  await page.goto('/login?next=/easyrecap/faktur-penjualan/route-batch');
  await expect(page).toHaveURL(/\/command\/dashboard$/);
  await expect(page.getByRole('button', { name: 'Buka Easy Recap', exact: true })).toHaveCount(0);
  expect(
    f.reads.some((path) => /^\/(branches|invoices|imports|receipts|dashboard)(\/|$)/.test(path)),
  ).toBe(false);
});

test('Command Settings permission opens the existing shared Settings with company data', async ({ page }) => {
  const fixture = await workspaceRoutingApi(page, { role: 'viewer' });
  fixture.actor.access = [{ workspace: 'command', menus: ['settings'] }];
  await page.route('**/api/settings*', route => route.fulfill({ json: {
    mode: 'simulation', accurate: { mode: 'simulation', configured: false },
    connections: [{ id: 'accurate', enabled: false, hasSecret: false }],
  } }));
  await page.goto('/login');
  await expect(page).toHaveURL(/\/command\/settings$/, { timeout: 15000 });
  await expect(page.getByRole('heading', { name: 'Accurate Online', exact: true })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('combobox', { name: 'Perusahaan yang diatur', exact: true })).toContainText('Company Routing');
  expect(fixture.reads).toContain('/branches');
  expect(fixture.errors).toEqual([]);
});

test('zero-access users get guidance and can sign out without a redirect loop', async ({
  page,
}) => {
  const f = await workspaceRoutingApi(page, { role: 'finance' });
  f.actor.access = [];
  await page.goto('/login');
  await expect(
    page.getByRole('heading', { name: 'Akses belum diberikan', exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Super Admin belum memberikan akses/)).toBeVisible();
  await page.getByRole('button', { name: 'Keluar akun', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('form', { name: 'Masuk ke intgrte', exact: true })).toBeVisible();
  expect(
    f.reads.some((path) => /^\/(branches|invoices|imports|receipts|dashboard)(\/|$)/.test(path)),
  ).toBe(false);
});
