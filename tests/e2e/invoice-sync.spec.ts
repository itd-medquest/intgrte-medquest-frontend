import { test, expect, type Page } from '@playwright/test';
import { workspaceRoutingApi } from '../helpers/workspace-routing-api';
import type { AccurateInvoiceCheck, Batch } from '../../src/features/easyrecap/imports/types';

type Status = AccurateInvoiceCheck['status'];
async function fixture(page: Page, statuses: Status[] = ['RELINK_REQUIRED']) {
  const f = await workspaceRoutingApi(page);
  f.batch.status = 'SUBMITTED';
  f.batch.mode = 'live';
  f.batch.accurateDestination = {
    branchId: 'company',
    databaseId: '99',
    databaseName: 'Test',
    targetBranchId: '300',
    targetBranchName: 'Test',
  };
  const original = structuredClone(f.batch.rows[0]);
  f.batch.rows = statuses.map((_, index) => ({
    ...structuredClone(original),
    id: `row-${index}`,
    invoiceId: `invoice-${index}`,
    status: 'QUEUED',
    syncStatus: 'SYNCED',
    canSyncAccurate: true,
    delivery: {
      status: 'SUCCEEDED',
      targetId: String(100 + index),
      targetNumber: `INV-SYNC-${index}`,
    },
    candidate: {
      ...structuredClone(original.candidate),
      number: `INV-SYNC-${index}`,
      sourceInvoiceNumber: `INV-SYNC-${index}`,
    },
  }));
  f.detail.invoice.sourceBatch = { batchId: f.batch.id, rowId: 'row-0' };
  f.detail.invoice.number = 'INV-SYNC-0';
  f.detail.delivery = {
    enabled: false,
    message:
      'Faktur penjualan belum ditemukan pada referensi Accurate yang tersimpan. Buka Faktur Penjualan dan lakukan Sync, lalu periksa kembali sisa tagihan.',
  };
  const calls: string[] = [];
  const cancellations: string[] = [];
  let failResolve = false;
  let pause: Promise<void> | null = null;
  let resume: (() => void) | undefined;
  let recovery: Batch | null = null;
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api/, '');
    if (['/imports/recovery-batch','/imports/recovery-batch/delete'].includes(path) && recovery) {
      if (path.endsWith('/delete') && route.request().method() === 'POST') {
        expect(route.request().postDataJSON()).toEqual({ version: 1 });
        cancellations.push(path);
        for (const row of f.batch.rows) {
          row.canSyncAccurate = true;
          row.syncStatus = 'SYNCED';
          row.recoveryBatchId = null;
        }
        recovery = null;
        return route.fulfill({ json: {} });
      }
      return route.fulfill({ json: recovery });
    }
    if (path === '/accurate/status')
      return route.fulfill({
        json: {
          enabled: true,
          configured: true,
          mode: 'live',
          taxPolicy: 'gross-no-tax',
          destinations: [f.batch.accurateDestination],
        },
      });
    const match = path.match(
      /^\/imports\/route-batch\/rows\/(row-(\d+))\/accurate-sync(\/resolve)?$/,
    );
    if (!match) return route.fallback();
    expect(route.request().method()).toBe('POST');
    const index = Number(match[2]),
      row = f.batch.rows[index];
    calls.push(path);
    const input = route.request().postDataJSON();
    expect(input.version).toBe(1);
    if (match[3]) {
      expect(input.confirmed).toBe(true);
      expect(input.syncVersion).toBe(row.accurateSync!.version);
      if (failResolve)
        return route.fulfill({
          status: 409,
          json: { error: 'Kondisi faktur berubah. Jalankan Sync kembali.' },
        });
      if (input.action === 'relink') {
        row.accurateSync = {
          ...row.accurateSync!,
          status: 'MATCHED',
          canRelink: false,
          canResubmit: false,
          message: 'Referensi diperbarui.',
          version: row.accurateSync!.version + 1,
        };
        row.delivery!.targetId = '900';
        f.detail.balance = { outstanding: 100000, checkedAt: '2026-11-26T09:00:00Z' };
        f.detail.delivery = { enabled: true, message: '' };
      } else {
        expect(input.action).toBe('edit');
        row.canSyncAccurate = false;
        row.syncStatus = 'RECOVERY_DRAFT';
        row.recoveryBatchId = 'recovery-batch';
        recovery = {
          ...structuredClone(f.batch),
          id: 'recovery-batch',
          status: 'PREVIEW',
          version: 1,
          recovery: { invoiceId: row.invoiceId!, originBatchId: f.batch.id, status: 'DRAFT' },
          rows: [
            {
              ...structuredClone(row),
              id: 'recovery-row',
              status: 'REVIEW',
              invoiceId: null,
              syncStatus: null,
              delivery: null,
              accurateSync: null,
              canSyncAccurate: false,
              recoveryBatchId: null,
            },
          ],
        };
        return route.fulfill({ json: { recoveryBatchId: 'recovery-batch' } });
      }
      return route.fulfill({ json: {} });
    }
    if (pause) await pause;
    const status = statuses[index];
    row.accurateSync = {
      status,
      version: (row.accurateSync?.version ?? 0) + 1,
      checkedAt: '2026-11-26T09:00:00Z',
      message:
        status === 'MISSING'
          ? 'Faktur tidak ditemukan di Accurate.'
          : status === 'RELINK_REQUIRED'
            ? 'Faktur ditemukan dengan ID baru.'
            : status === 'ERROR'
              ? 'Accurate tidak dapat dihubungi. Keberadaan faktur belum dapat dipastikan.'
              : status === 'HELD'
                ? 'Ada penerimaan yang sudah berhasil. Periksa riwayat.'
                : status === 'DIFFERENT'
                  ? 'Customer atau total faktur berbeda.'
                  : 'Faktur tersedia.',
      targetId: status === 'MISSING' || status === 'ERROR' ? null : '900',
      canRelink: status === 'RELINK_REQUIRED',
      canResubmit: status === 'MISSING',
    };
    return route.fulfill({ json: row.accurateSync });
  });
  return {
    ...f,
    calls,
    cancellations,
    fail: (value: boolean) => {
      failResolve = value;
    },
    pause: () => {
      pause = new Promise<void>((resolve) => {
        resume = resolve;
      });
    },
    resume: () => {
      resume?.();
      pause = null;
    },
  };
}

test('invoice recovery can be cancelled with confirmation and returns to the original batch', async ({
  page,
}) => {
  const f = await fixture(page, ['MISSING']);
  await page.goto('/easyrecap/faktur-penjualan/route-batch');
  const row = page.locator('#invoice-row-row-0');
  await row.getByRole('button', { name: 'Sync Accurate INV-SYNC-0', exact: true }).click();
  await row.getByRole('button', { name: 'Edit & kirim ulang', exact: true }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Buka draft untuk diedit', exact: true })
    .click();
  await expect(page).toHaveURL(/faktur-penjualan\/recovery-batch\?review=1$/);
  await page.getByRole('dialog').getByRole('button', { name: 'Tutup', exact: true }).click();
  await page.getByRole('button', { name: 'Batalkan draft pemulihan', exact: true }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Batalkan draft pemulihan faktur?' });
  await expect(dialog).toContainText('Dokumen sumber dan riwayat perubahan tetap disimpan');
  await dialog.getByRole('button', { name: 'Kembali', exact: true }).click();
  expect(f.cancellations).toEqual([]);
  await page.getByRole('button', { name: 'Batalkan draft pemulihan', exact: true }).click();
  await dialog.getByRole('button', { name: 'Batalkan pemulihan', exact: true }).click();
  await expect(page).toHaveURL(/faktur-penjualan\/route-batch$/);
  await expect(
    row.getByRole('button', { name: 'Sync Accurate INV-SYNC-0', exact: true }),
  ).toBeEnabled();
  expect(f.cancellations).toEqual(['/imports/recovery-batch/delete']);
  expect(f.writes.some((path) => /submit|sync$/.test(path))).toBe(false);
  expect(f.errors).toEqual([]);
});

for (const mobile of [false, true]) {
  for (const status of ['SYNCED', 'NEEDS_REVIEW'] as const) {
    test(`invoice detail opens editable recovery directly for ${status} (${mobile ? 'mobile' : 'desktop'})`, async ({
      page,
    }) => {
      if (mobile) await page.setViewportSize({ width: 390, height: 844 });
      const f = await fixture(page, ['MISSING']);
      const row = f.batch.rows[0];
      row.syncStatus = status;
      if (status === 'NEEDS_REVIEW') row.delivery = { status, targetId: null, targetNumber: null };
      await page.goto('/easyrecap/faktur-penjualan/route-batch');
      await page.getByRole('button', { name: 'Periksa INV-SYNC-0', exact: true }).click();
      const detail = page.getByRole('dialog');
      await expect(
        detail.getByRole('button', { name: 'Edit item Service Routing', exact: true }),
      ).toHaveCount(0);
      await detail.getByRole('button', { name: 'Sync Accurate INV-SYNC-0', exact: true }).click();
      await detail.getByRole('button', { name: 'Edit & kirim ulang', exact: true }).click();
      const confirm = page.getByRole('alertdialog');
      await expect(confirm).toContainText('detail dapat diedit');
      await confirm.getByRole('button', { name: 'Batal', exact: true }).click();
      await expect(detail).toBeVisible();
      expect(f.calls.filter((path) => path.endsWith('/resolve'))).toHaveLength(0);
      await detail.getByRole('button', { name: 'Edit & kirim ulang', exact: true }).click();
      await confirm.getByRole('button', { name: 'Buka draft untuk diedit', exact: true }).click();
      await expect(page).toHaveURL(/faktur-penjualan\/recovery-batch\?review=1$/);
      await expect(
        detail.getByRole('combobox', { name: 'Status Invoices', exact: true }),
      ).toBeEnabled();
      await detail.getByRole('button', { name: 'Edit item Service Routing', exact: true }).click();
      await expect(detail.getByRole('textbox', { name: 'Nama item', exact: true })).toBeEditable();
      await page.screenshot({
        path: `tmp/invoice-detail-recovery-${status}-${mobile ? 'mobile' : 'desktop'}.png`,
      });
      expect(f.errors).toEqual([]);
      expect(f.writes.some((path) => /submit/.test(path))).toBe(false);
    });
  }

  test(`Sync per invoice confirms relinking, survives refresh and restores receipt review ${mobile ? 'mobile' : 'desktop'}`, async ({
    page,
  }) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    const f = await fixture(page);
    await page.goto('/easyrecap/penerimaan-penjualan/route-receipt');
    const warning = page.getByRole('status').filter({ hasText: 'Draft tetap tersimpan' });
    await expect(warning).toBeVisible();
    await expect(
      warning.getByRole('button', { name: 'Periksa kembali sisa tagihan', exact: true }),
    ).toBeVisible();
    await warning.getByRole('button', { name: 'Lihat Faktur Penjualan', exact: true }).click();
    await expect(page).toHaveURL(/faktur-penjualan\/route-batch\?row=row-0$/);
    const row = page.locator('#invoice-row-row-0');
    await expect(row).toBeFocused();
    await row.getByRole('button', { name: 'Sync Accurate INV-SYNC-0', exact: true }).click();
    await expect(row.getByText('Tidak tersinkron', { exact: true })).toHaveAttribute(
      'data-variant',
      'destructive',
    );
    expect(f.calls).toHaveLength(1);
    await row.getByRole('button', { name: 'Hubungkan ulang', exact: true }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('tanpa mengubah isi faktur Accurate');
    await dialog.getByRole('button', { name: 'Batal', exact: true }).click();
    expect(f.calls).toHaveLength(1);
    await row.getByRole('button', { name: 'Hubungkan ulang', exact: true }).click();
    f.fail(true);
    await dialog.getByRole('button', { name: 'Hubungkan ulang', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('Jalankan Sync kembali');
    await expect(row.getByText('Tidak tersinkron', { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Batal', exact: true }).click();
    f.fail(false);
    await row.getByRole('button', { name: 'Sync Accurate INV-SYNC-0', exact: true }).click();
    await row.getByRole('button', { name: 'Hubungkan ulang', exact: true }).click();
    await dialog.getByRole('button', { name: 'Hubungkan ulang', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(row).toBeFocused();
    await expect(row.getByText('Tersinkron', { exact: true })).toHaveAttribute(
      'data-variant',
      'success',
    );
    await page.reload();
    await expect(
      page.locator('#invoice-row-row-0').getByText('Tersinkron', { exact: true }),
    ).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/penerimaan-penjualan\/route-receipt$/);
    await expect(page.getByText('Sisa tagihan Accurate', { exact: true })).toBeVisible();
    expect(f.errors).toEqual([]);
    expect(f.writes.filter((path) => /submit|sync$/.test(path))).toEqual([]);
  });

  test(`bulk Sync distinguishes missing, recreated, different and failed checks without resubmitting ${mobile ? 'mobile' : 'desktop'}`, async ({
    page,
  }) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    const f = await fixture(page, [
      'MATCHED',
      'MISSING',
      'RELINK_REQUIRED',
      'DIFFERENT',
      'ERROR',
      'HELD',
    ]);
    await page.goto('/easyrecap/faktur-penjualan/route-batch');
    await page.getByRole('button', { name: 'Sync Accurate', exact: true }).click();
    await expect(
      page.getByRole('status').filter({ hasText: '6/6 faktur diperiksa' }),
    ).toBeVisible();
    expect(f.calls).toHaveLength(6);
    expect(f.calls.some((path) => path.endsWith('/resolve'))).toBe(false);
    await expect(page.getByText('Tidak tersinkron', { exact: true })).toHaveCount(4);
    await expect(page.getByText('Gagal diperiksa', { exact: true })).toHaveAttribute(
      'data-variant',
      'warning',
    );
    await expect(
      page.locator('#invoice-row-row-4').getByRole('button', { name: 'Edit & kirim ulang' }),
    ).toHaveCount(0);
    await expect(
      page.locator('#invoice-row-row-5').getByRole('button', { name: 'Hubungkan ulang' }),
    ).toHaveCount(0);
    await page
      .locator('#invoice-row-row-1')
      .getByText('Tidak tersinkron', { exact: true })
      .scrollIntoViewIfNeeded();
    await page.screenshot({
      path: `tmp/invoice-sync-${mobile ? 'mobile' : 'desktop'}.png`,
      fullPage: true,
    });
    const row = page.locator('#invoice-row-row-1');
    await row.getByRole('button', { name: 'Edit & kirim ulang', exact: true }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('detail dapat diedit dan diperiksa sebelum dikirim ulang');
    expect(f.calls).toHaveLength(6);
    await dialog.getByRole('button', { name: 'Buka draft untuk diedit', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => f.calls.filter((path) => path.endsWith('/resolve')).length).toBe(1);
    await expect(page).toHaveURL(/faktur-penjualan\/recovery-batch\?review=1$/);
    await expect(page.getByText(/Draft pemulihan faktur\. Edit rincian/)).toBeVisible();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Edit item Service Routing', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Nama item', exact: true })).toBeEditable();
    expect(f.errors).toEqual([]);
  });
}

test('bulk Sync exposes progress, can stop between invoices and keeps results already checked', async ({
  page,
}) => {
  const f = await fixture(page, ['MATCHED', 'MISSING', 'MATCHED']);
  f.pause();
  await page.goto('/easyrecap/faktur-penjualan/route-batch');
  await page.getByRole('button', { name: 'Sync Accurate', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sync 0/3', exact: true })).toBeDisabled();
  await expect(
    page.getByRole('button', { name: 'Sync Accurate INV-SYNC-1', exact: true }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Hentikan Sync', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Menunggu pemeriksaan terakhir…', exact: true }),
  ).toBeDisabled();
  f.resume();
  await expect(page.getByRole('status').filter({ hasText: '1/3 faktur diperiksa' })).toBeVisible();
  expect(f.calls).toHaveLength(1);
  await expect(
    page.locator('#invoice-row-row-0').getByText('Tersinkron', { exact: true }),
  ).toBeVisible();
});

test('draft and simulation batches retain Refresh preview and never call live Sync', async ({
  page,
}) => {
  const f = await workspaceRoutingApi(page);
  await page.goto('/easyrecap/faktur-penjualan/route-batch');
  await page.getByRole('button', { name: 'Refresh preview', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Sync Accurate/ })).toHaveCount(0);
  expect(f.writes).toEqual([]);
});

test('a receipt link focuses its invoice on a later page without trapping pagination', async ({
  page,
}) => {
  await fixture(
    page,
    Array.from({ length: 30 }, () => 'MATCHED'),
  );
  await page.goto('/easyrecap/faktur-penjualan/route-batch?row=row-29');
  await expect(page.locator('#invoice-row-row-29')).toBeFocused();
  await page.getByRole('button', { name: 'Halaman invoice: sebelumnya', exact: true }).click();
  await expect(page.locator('#invoice-row-row-0')).toBeVisible();
  await expect(page.locator('#invoice-row-row-29')).toHaveCount(0);
});
