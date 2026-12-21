import { expect, test, type Page } from '@playwright/test';
import type { ReceiptRow } from '../../src/features/easyrecap/receipts/types';
import { workspaceRoutingApi } from '../helpers/workspace-routing-api';

const token = 'a'.repeat(64);
async function receiptsFixture(page: Page, blocked = false) {
  const f = await workspaceRoutingApi(page, { role: 'finance' });
  let items: ReceiptRow[] = [
    {
      mode: 'simulation',
      invoiceId: 'invoice-1',
      invoiceNumber: 'DRAFT-ZNT-2026-10482',
      customer: 'Citra Wijaya',
      branchId: 'company',
      branchName: 'Company Routing',
      sourceKey: 'source-1',
      sourceMethod: 'bank',
      paidAt: '2026-11-24',
      gross: 666000,
      grouped: false,
      paymentCount: 1,
      status: 'TO_REVIEW',
      draft: null,
      error: null,
      simulationDeletion: { allowed: true, token },
    },
  ];
  const deletes: unknown[] = [];
  await page.route('**/api/receipts**', async (route) => {
    if (route.request().method() === 'POST' && route.request().url().endsWith('/delete')) {
      deletes.push(route.request().postDataJSON());
      if (blocked)
        return route.fulfill({
          status: 409,
          json: { error: 'Data simulasi berubah. Muat ulang sebelum menghapus.' },
        });
      items = [];
      return route.fulfill({ json: { ok: true } });
    }
    return route.fulfill({
      json: {
        items,
        total: items.length,
        page: 1,
        pageSize: 25,
        summary: { review: items.length, draft: 0, processing: 0, succeeded: 0, attention: 0 },
      },
    });
  });
  return {
    ...f,
    deletes,
    live: () => {
      items[0].mode = 'live';
      items[0].simulationDeletion = null;
    },
  };
}

for (const mobile of [false, true])
  test(`receipt simulation deletion confirms, cancels, and stays deleted after refresh (${mobile ? 'mobile' : 'desktop'})`, async ({
    page,
  }) => {
    const f = await receiptsFixture(page);
    await page.setViewportSize({ width: mobile ? 390 : 1500, height: 950 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/easyrecap/penerimaan-penjualan');
    const trigger = page.getByRole('button', {
      name: 'Hapus simulasi DRAFT-ZNT-2026-10482',
      exact: true,
    });
    await trigger.click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('Dokumen sumber dan jejak audit tetap disimpan.');
    await dialog.getByRole('button', { name: 'Batal', exact: true }).click();
    expect(f.deletes).toEqual([]);
    await expect(trigger).toBeFocused();
    await trigger.click();
    await page.screenshot({ path: `tmp/delete-simulation-${mobile ? 'mobile' : 'desktop'}.png` });
    await dialog.getByRole('button', { name: 'Hapus simulasi', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText('Citra Wijaya', { exact: true })).toHaveCount(0);
    expect(f.deletes).toEqual([{ token }]);
    await page.reload();
    await expect(
      page.getByText('Belum ada penerimaan untuk direview', { exact: true }),
    ).toBeVisible();
    expect(f.errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });

test('a rejected deletion retains the confirmation, error, and simulation', async ({ page }) => {
  const f = await receiptsFixture(page, true);
  await page.goto('/easyrecap/penerimaan-penjualan');
  await page
    .getByRole('button', { name: 'Hapus simulasi DRAFT-ZNT-2026-10482', exact: true })
    .click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'Hapus simulasi', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Data simulasi berubah.');
  await expect(dialog.getByRole('button', { name: 'Batal', exact: true })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Batal', exact: true }).click();
  await expect(page.getByText('Citra Wijaya', { exact: true })).toBeVisible();
  expect(f.deletes).toEqual([{ token }]);
});

test('actual receipts have no simulation delete icon even with a DRAFT document number', async ({
  page,
}) => {
  const f = await receiptsFixture(page);
  f.live();
  await page.goto('/easyrecap/penerimaan-penjualan');
  await expect(page.getByText('Citra Wijaya', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Hapus simulasi/ })).toHaveCount(0);
  expect(f.deletes).toEqual([]);
});

test('invoice simulation deletion sends the batch version and returns to history after deleting the last invoice', async ({
  page,
}) => {
  const f = await workspaceRoutingApi(page);
  f.batch.status = 'SUBMITTED';
  f.batch.rows[0].invoiceId = 'sim-invoice';
  f.batch.rows[0].syncStatus = 'SYNCED';
  f.batch.rows[0].simulationDeletion = { allowed: true, token };
  const deletes: unknown[] = [];
  await page.route('**/api/imports/route-batch/rows/row-route/simulation/delete', async (route) => {
    deletes.push(route.request().postDataJSON());
    f.batch.rows = [];
    f.batch.status = 'DELETED';
    f.batch.version++;
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto('/easyrecap/faktur-penjualan/route-batch');
  await page.getByRole('button', { name: 'Hapus simulasi INV-ROUTING', exact: true }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('penerimaan simulasi terkait');
  await dialog.getByRole('button', { name: 'Hapus simulasi', exact: true }).click();
  await expect(page).toHaveURL(/\/easyrecap\/faktur-penjualan$/);
  expect(deletes).toEqual([{ token, version: 1 }]);
  expect(f.errors).toEqual([]);
});

test('actual invoices never expose the simulation delete control', async ({ page }) => {
  const f = await workspaceRoutingApi(page);
  f.batch.mode = 'live';
  f.batch.status = 'SUBMITTED';
  f.batch.rows[0].invoiceId = 'live-invoice';
  f.batch.rows[0].syncStatus = 'SYNCED';
  f.batch.rows[0].delivery = { status: 'SUCCEEDED', targetId: '123', targetNumber: 'INV-ROUTING' };
  f.batch.rows[0].simulationDeletion = null;
  await page.goto('/easyrecap/faktur-penjualan/route-batch');
  await expect(
    page.getByRole('button', { name: 'Periksa INV-ROUTING', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /^Hapus simulasi/ })).toHaveCount(0);
});
