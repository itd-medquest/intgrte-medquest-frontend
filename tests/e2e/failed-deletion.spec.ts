import { test, expect } from '@playwright/test';
import { workspaceRoutingApi } from '../helpers/workspace-routing-api';

for (const type of ['batch', 'invoice', 'receipt'] as const) {
  test(`confirm or cancel failed ${type} deletion`, async ({ page }) => {
    const f = await workspaceRoutingApi(page);
    const receipt = type === 'receipt';
    const path = receipt ? 'receipts' : 'imports';
    f.batch.status = 'SUBMITTED';
    Object.assign(f.batch.rows[0], {
      invoiceId: 'invoice-route',
      status: 'QUEUED',
      syncStatus: 'FAILED',
      delivery: { status: 'FAILED', targetId: null, targetNumber: null },
    });
    const counts = {
      sent: 0,
      draft: 0,
      failed: 1,
      processing: 0,
      redeem: 0,
      simulation: 0,
      local: 0,
    };
    let deletes = 0;
    await page.route('**/api/imports/overview*', (route) =>
      route.fulfill({
        json: {
          items: deletes
            ? []
            : [{ ...f.batch, invoiceCount: 1, references: ['INV-ROUTING'], counts }],
          total: deletes ? 0 : 1,
          summary: counts,
        },
      }),
    );
    await page.route(/\/api\/receipts\?/, (route) =>
      route.fulfill({
        json: {
          items: deletes
            ? []
            : [
                {
                  invoiceId: 'invoice-route',
                  invoiceNumber: 'INV-ROUTING',
                  customer: 'Customer',
                  branchId: 'company',
                  branchName: 'Company',
                  sourceKey: 'key',
                  sourceMethod: 'cash',
                  paidAt: '2026-11-24',
                  gross: 100,
                  grouped: false,
                  paymentCount: 1,
                  status: 'NEEDS_REVIEW',
                  mode: 'live',
                  draft: { ...f.detail.draft, status: 'NEEDS_REVIEW' },
                },
              ],
          total: deletes ? 0 : 1,
          page: 1,
          pageSize: 25,
          summary: { review: 0, draft: 0, attention: 1, processing: 0, succeeded: 0 },
        },
      }),
    );
    await page.route(`**/api/${path}/failed/delete`, async (route) => {
      const request = route.request();
      expect(request.method()).toBe('POST');
      const body = request.postDataJSON();
      if (!receipt) expect(body.rowId).toBe(type === 'invoice' ? 'row-route' : undefined);
      if (body.confirmation) {
        expect(body.confirmation).toBe('approved-plan');
        if (receipt) expect(body.batch).toBe(true);
        deletes++;
        return route.fulfill({ json: { deleted: 1, empty: true } });
      }
      return route.fulfill({
        json: { numbers: ['INV-ROUTING'], token: 'approved-plan', batchId: 'route-batch' },
      });
    });
    await page.goto(
      '/easyrecap/' +
        (receipt
          ? 'penerimaan-penjualan'
          : 'faktur-penjualan' + (type === 'invoice' ? '/route-batch' : '')),
    );
    const trigger = page.getByRole('button', { name: /Hapus (faktur|penerimaan) gagal/ });
    await trigger.click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('INV-ROUTING');
    await dialog.getByRole('button', { name: 'Batal' }).click();
    expect(deletes).toBe(0);
    await trigger.click();
    if (receipt) await dialog.getByRole('button', { name: /Pilih semua/ }).click();
    await dialog.getByRole('button', { name: 'Ya, hapus permanen' }).click();
    await expect(trigger).toHaveCount(0);
    expect(deletes).toBe(1);
    expect(f.errors).toEqual([]);
  });
}
