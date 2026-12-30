import { test, expect } from '@playwright/test';
import { workspaceRoutingApi } from '../helpers/workspace-routing-api';

for (const mobile of [false, true])
  for (const type of ['batch', 'invoice', 'receipt'] as const) {
    test(`${mobile ? 'mobile' : 'desktop'} confirm or cancel failed ${type} deletion`, async ({
      page,
    }) => {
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
        sent: mobile && type === 'batch' ? 1 : 0,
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
              : [
                  {
                    ...f.batch,
                    invoiceCount: counts.sent + counts.failed,
                    references: ['INV-ROUTING'],
                    counts,
                  },
                ],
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
                    syncTargets: ['receipt-route'],
                    accurateSync: {
                      status: 'MISSING',
                      canEdit: true,
                      message:
                        'Penerimaan tidak ditemukan di Accurate. Buka draft untuk mengedit dan mengirim ulang.',
                      checkedAt: '2026-11-24T12:00:00Z',
                    },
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
      const row = page.locator('tbody tr').filter({ has: trigger });
      if (mobile) {
        for (const width of [320, 390]) {
          await page.setViewportSize({ width, height: 840 });
          await expect(row).toHaveCSS('display', 'grid');
          expect(await row.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(
            1,
          );
          expect(await row.evaluate((el) => el.getBoundingClientRect().right <= innerWidth)).toBe(
            true,
          );
          if (type !== 'invoice') {
            const heading = await row.locator('td').first().boundingBox();
            const chip = await row.locator('[data-slot="badge"]').first().boundingBox();
            expect(
              chip &&
                heading &&
                chip.x >= heading.x + heading.width &&
                Math.abs(chip.y - heading.y) < 5,
            ).toBeTruthy();
          }
          if (receipt) {
            const edit = row.getByRole('button', { name: 'Edit & kirim ulang' });
            await expect(edit).toHaveText('');
            await expect(row.getByRole('button', { name: /Sync Accurate/ })).toHaveAttribute(
              'data-variant',
              'outline',
            );
            const open = await row.getByRole('button', { name: 'Buka' }).boundingBox();
            const pencil = await edit.boundingBox();
            expect(open && pencil && Math.abs(open.y - pencil.y) < 4).toBeTruthy();
          }
          if (type === 'invoice') {
            const inspect = row.getByText('Periksa', { exact: true });
            await expect(inspect).toBeVisible();
            expect(await inspect.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThan(
              30,
            );
          }
          await expect(trigger).toHaveCSS('min-height', '42px');
        }
        await page.getByRole('button', { name: 'Gunakan mode gelap' }).click();
        await expect(page.locator('html')).toHaveClass(/dark/);
        await expect(page.locator('html')).not.toHaveAttribute('data-theme-reveal', '');
      } else await expect(row).toHaveCSS('display', 'table-row');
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
