import { expect, test } from '@playwright/test';
import { workspaceRoutingApi } from '../helpers/workspace-routing-api';

test('approval first, no sales or other PV queries for an approver', async ({ page }) => {
  const f = await workspaceRoutingApi(page, { role: 'director' });
  f.actor.access = [{ workspace: 'recap', menus: ['dashboard', 'pvApprovals'] }];
  await page.setViewportSize({ width: 360, height: 740 });
  await page.route('**/api/payment-vouchers/notifications', (route) =>
    route.fulfill({
      json: { items: [{ id: '1', number: 'PV/TEST/001', role: 'Direktur' }], publicKey: null },
    }),
  );
  await page.goto('/easyrecap/dashboard');
  const card = page.getByRole('button', { name: 'Approval Payment Voucher' });
  await expect(card).toBeInViewport();
  await expect(
    page
      .getByRole('region', { name: 'Payment Voucher', exact: true })
      .getByText('PV/TEST/001 · Direktur'),
  ).toBeVisible();
  await expect(page.getByText('Ringkasan Faktur & Penerimaan Penjualan')).toHaveCount(0);
  expect(f.reads.filter((path) => path.startsWith('/dashboard') || path === '/branches')).toEqual(
    [],
  );
  await page.getByRole('region', { name: 'Payment Voucher', exact: true }).click();
  await expect(page).toHaveURL(/payment-voucher\/approval$/);
});

for (const menu of ['imports', 'receipts'] as const)
  test('sales dashboard limits shortcuts and detail to ' + menu, async ({ page }) => {
    const f = await workspaceRoutingApi(page, { role: 'employee' });
    f.actor.access = [{ workspace: 'recap', menus: ['dashboard', menu] }];
    await page.goto('/easyrecap/dashboard');
    const invoices = menu === 'imports';
    const section = page.getByRole('region', { name: 'Penjualan', exact: true });
    const card = section.getByRole('button', {
      name: invoices ? 'Faktur Penjualan' : 'Penerimaan Penjualan',
      exact: true,
    });
    await expect(card).toBeVisible();
    await expect(
      section.getByRole('button', {
        name: invoices ? 'Penerimaan Penjualan' : 'Faktur Penjualan',
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(section.getByText('Invoice terbaru')).toHaveCount(invoices ? 1 : 0);
    expect(f.reads).not.toContain('/dashboard/payment-vouchers');
    expect(f.reads).not.toContain('/payment-vouchers/notifications');
    await expect(page.locator('.heading-actions button')).toHaveCount(1);
    await card.click();
    await expect(page).toHaveURL(invoices ? /faktur-penjualan$/ : /penerimaan-penjualan$/);
  });

test('dashboard-only accounts have a clear empty state', async ({ page }) => {
  const f = await workspaceRoutingApi(page, { role: 'viewer' });
  await page.goto('/easyrecap/dashboard');
  await expect(page.getByText(/Belum ada menu kerja/)).toBeVisible();
  expect(f.reads).not.toContain('/dashboard');
});

test('full access shows scoped counts and mixed sales destinations', async ({ page }) => {
  const f = await workspaceRoutingApi(page);
  await page.route('**/api/dashboard?*', (route) => {
    const invoice = {
      total: 10,
      synced: 6,
      pending: 2,
      processing: 1,
      failed: 1,
      local: 0,
      simulation: 0,
    };
    const receipt = { ...invoice, total: 8, failed: 0, synced: 5 };
    return route.fulfill({
      json: {
        summary: {
          total: 18,
          synced: 11,
          pending: 4,
          processing: 2,
          failed: 1,
          closed: 10,
          open: 0,
          outstanding: 0,
        },
        breakdown: { invoice, receipt },
        hasActiveWork: false,
        rate: 91.7,
        trend: [],
        recent: [],
        errors: [],
      },
    });
  });
  await page.route('**/api/dashboard/payment-vouchers', (route) =>
    route.fulfill({ json: { requests: 71, lists: 12, payments: 3 } }),
  );
  await page.route('**/api/payment-vouchers/notifications', (route) =>
    route.fulfill({ json: { items: [], publicKey: null } }),
  );
  await page.goto('/easyrecap/dashboard');
  const section = page.getByRole('region', { name: 'Payment Voucher', exact: true });
  await expect(page.locator('.heading-actions button')).toHaveCount(9);
  await expect(section.getByRole('button').first()).toHaveText('Approval Payment Voucher');
  await expect(section.getByText('71', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Buka aktivitas sinkronisasi' })).toBeVisible();
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.locator('.workspace-content').evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
  }
  await page.getByRole('heading', { name: 'Aktivitas sinkronisasi' }).click();
  await page.getByRole('menuitem', { name: 'Penerimaan Penjualan' }).click();
  await expect(page).toHaveURL(/penerimaan-penjualan$/);
  expect(f.errors).toEqual([]);
});

for (const scenario of ['finance', 'director', 'requests'] as const) {
  test('shortcuts and PV summary for ' + scenario, async ({ page }) => {
    const f = await workspaceRoutingApi(page, { role: 'employee' });
    const sales = scenario === 'finance';
    f.actor.access = [
      {
        workspace: 'recap',
        menus: sales
          ? ['dashboard', 'pvApprovals', 'pvRequests', 'imports', 'receipts']
          : scenario === 'director'
            ? ['dashboard', 'pvApprovals', 'pvRequests']
            : ['dashboard', 'pvRequests'],
      },
    ];
    await page.route('**/api/dashboard/payment-vouchers', (route) =>
      route.fulfill({
        json: {
          requests: sales ? 4 : 0,
          requestStatus: {
            draft: 0,
            waiting: sales ? 2 : 0,
            ready: sales ? 1 : 0,
            returned: sales ? 1 : 0,
          },
        },
      }),
    );
    await page.route('**/api/payment-vouchers/notifications', (route) =>
      route.fulfill({ json: { items: [], publicKey: null } }),
    );
    await page.goto('/easyrecap/dashboard');
    const buttons = page.locator('.heading-actions button');
    await expect(buttons).toHaveCount(sales ? 4 : scenario === 'director' ? 2 : 1);
    if (sales)
      await expect(buttons).toHaveText([
        'Approval PV',
        'Pengajuan PV',
        'Penerimaan Penjualan',
        'Faktur Penjualan',
      ]);
    const section = page.getByRole('region', { name: 'Payment Voucher', exact: true });
    await expect(section.locator('dd')).toHaveText(
      sales ? ['0', '2', '1', '1'] : ['0', '0', '0', '0'],
    );
    await page.setViewportSize({ width: 360, height: 780 });
    expect(await section.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await section.getByRole('button', { name: 'Pengajuan PV' }).click();
    await expect(page).toHaveURL(/pengajuan/);
  });
}
