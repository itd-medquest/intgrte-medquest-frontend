import { expect, test, type Page } from '@playwright/test';
import type {
  ReceiptAccurateCheck,
  ReceiptDraft,
  ReceiptRow,
  ReceiptSyncTarget,
} from '../../src/features/easyrecap/receipts/types';
import { workspaceRoutingApi } from '../helpers/workspace-routing-api';
import { selectOption } from '../helpers/select-option';

async function fixture(page: Page, outcomes: ReceiptAccurateCheck['status'][] = ['MISSING']) {
  const f = await workspaceRoutingApi(page, { role: 'finance' });
  const { detail } = f;
  Object.assign(detail.draft, {
    mode: 'live',
    status: 'SUCCEEDED',
    mappingId: 'mapping',
    mappingVersion: 1,
    bank: 'BCA',
    method: 'QRIS',
    bankAccountNo: '110101',
    bankAccountName: 'Test bank',
    feeAccountNo: '610001',
    feeAccountName: 'Test expense',
    rateBps: 70,
    feeAmount: 700,
    netAmount: 99300,
    targetId: '77',
    targetNumber: 'RC-ROUTING',
    attemptedAt: '2026-11-24T00:00:00Z',
    completedAt: '2026-11-24T00:01:00Z',
  });
  detail.canSyncAccurate = true;
  detail.configuration.mappings = [
    {
      id: 'mapping',
      version: 1,
      branchId: 'company',
      databaseId: '99',
      bank: 'BCA',
      method: 'QRIS',
      accountId: '101',
      accountNo: '110101',
      accountName: 'Test bank',
      feeAccountId: '201',
      feeAccountNo: '610001',
      feeAccountName: 'Test expense',
    },
  ];
  detail.validation = { editable: true, message: null };
  detail.delivery = { enabled: false, message: '' };
  detail.source.key = 'source-1';
  detail.settlement = {
    available: 100000,
    settled: 100000,
    remaining: 0,
    invoiceGross: 100000,
    invoiceSettled: 100000,
    invoiceRemaining: 0,
    payments: [
      {
        key: 'source-1',
        method: 'qris',
        paidAt: '2026-11-24',
        gross: 100000,
        settled: 100000,
        remaining: 0,
        receiptId: detail.draft.id,
      },
    ],
    history: [],
    feeBasis: {
      CREDIT_CARD: { gross: 0, fee: 0 },
      DEBIT_CARD: { gross: 0, fee: 0 },
      QRIS: { gross: 0, fee: 0 },
      BANK_TRANSFER: { gross: 0, fee: 0 },
    },
    feeBasisByRate: [],
  };
  const checks: string[] = [],
    resolutions: unknown[] = [],
    saves: Record<string, unknown>[] = [],
    targetQueries: URL[] = [];
  let paused: Promise<void> | undefined, release: (() => void) | undefined;
  let failResolve = false;
  const targets = (): ReceiptSyncTarget[] =>
    outcomes.map((_, index) => ({
      id: index === 0 ? detail.draft.id : `other-${index}`,
      version: index === 0 ? detail.draft.version : 1,
      number: index === 0 ? detail.draft.number : `RC-OTHER-${index}`,
    }));
  await page.route('**/api/receipts**', async (route) => {
    const url = new URL(route.request().url()),
      method = route.request().method(),
      path = url.pathname.slice(4);
    if (path === '/receipts/accurate-sync/targets') {
      targetQueries.push(url);
      return route.fulfill({ json: targets() });
    }
    const match = path.match(/^\/receipts\/([^/]+)\/accurate-sync(\/resolve)?$/);
    if (match) {
      const input = route.request().postDataJSON();
      if (match[2]) {
        resolutions.push(input);
        expect(input.confirmed).toBe(true);
        expect(input.version).toBe(detail.accurateSync?.receiptVersion);
        if (failResolve)
          return route.fulfill({
            status: 409,
            json: { error: 'Penerimaan berubah. Jalankan Sync kembali.' },
          });
        if (input.action === 'edit') {
          Object.assign(detail.draft, {
            status: 'DRAFT',
            mappingId: null,
            mappingVersion: null,
            targetId: null,
            targetNumber: null,
            attemptedAt: null,
            completedAt: null,
            amountMode: 'GROSS',
            inputAmount: 100000,
            error: null,
            version: detail.draft.version + 1,
          });
          detail.canSyncAccurate = false;
          detail.accurateSync = {
            ...detail.accurateSync!,
            receiptVersion: detail.draft.version,
            canEdit: false,
          };
          detail.balance = { outstanding: 100000, checkedAt: '2026-11-26T00:00:00Z' };
          detail.delivery = { enabled: true, message: '' };
        } else {
          detail.draft.status = 'SUCCEEDED';
          detail.draft.targetId = '900';
          detail.draft.version++;
          detail.accurateSync = {
            ...detail.accurateSync!,
            status: 'MATCHED',
            canRelink: false,
            receiptVersion: detail.draft.version,
          };
        }
        return route.fulfill({ json: detail.draft });
      }
      checks.push(match[1]);
      if (paused) await paused;
      const index = match[1] === detail.draft.id ? 0 : Number(match[1].split('-')[1]);
      const status = outcomes[index];
      expect(input.version).toBe(index === 0 ? detail.draft.version : 1);
      if (index === 0 && !['MATCHED', 'ERROR'].includes(status)) {
        detail.draft.status = 'NEEDS_REVIEW';
        detail.draft.version++;
      }
      const check: ReceiptAccurateCheck = {
        receiptId: match[1],
        receiptVersion: index === 0 ? detail.draft.version : 1,
        status,
        version: (detail.accurateSync?.version ?? 0) + 1,
        checkedAt: '2026-11-26T00:00:00Z',
        targetId: status === 'RELINK_REQUIRED' ? '900' : null,
        canEdit: status === 'MISSING',
        canRelink: status === 'RELINK_REQUIRED',
        message:
          status === 'MISSING'
            ? 'Penerimaan tidak ditemukan di Accurate.'
            : status === 'ERROR'
              ? 'Accurate tidak dapat dihubungi.'
              : 'Hasil pemeriksaan penerimaan.',
      };
      if (index === 0) {
        detail.accurateSync = check;
        if (status === 'MISSING')
          Object.assign(detail.settlement!, {
            settled: 0,
            remaining: 100000,
            invoiceSettled: 0,
            invoiceRemaining: 100000,
          });
      }
      return route.fulfill({ json: check });
    }
    if (path === '/receipts/' + detail.draft.id && method === 'POST') {
      const input = route.request().postDataJSON();
      saves.push(input);
      Object.assign(detail.draft, input, {
        version: detail.draft.version + 1,
        grossAmount: input.inputAmount,
        rateBps: input.rateOverrideBps ?? 70,
        bank: 'BCA',
        method: 'QRIS',
        bankAccountNo: '110101',
        bankAccountName: 'Test bank',
      });
      detail.draft.feeAmount = Math.ceil((detail.draft.grossAmount * detail.draft.rateBps) / 10000);
      detail.draft.netAmount = detail.draft.grossAmount - detail.draft.feeAmount;
      detail.accurateSync = null;
      return route.fulfill({ json: detail.draft });
    }
    if (path === '/receipts/' + detail.draft.id) return route.fulfill({ json: detail });
    if (path === '/receipts') {
      const row: ReceiptRow = {
        invoiceId: detail.draft.invoiceId,
        invoiceNumber: detail.invoice.number,
        customer: detail.invoice.customer,
        branchId: 'company',
        branchName: 'Company Routing',
        sourceKey: 'source-1',
        sourceMethod: 'qris',
        paidAt: '2026-11-24',
        gross: 100000,
        grouped: false,
        paymentCount: 1,
        status: detail.draft.status,
        draft: detail.draft,
        error: detail.draft.error,
        mode: detail.draft.mode,
        accurateSync: detail.accurateSync,
        syncTargets: detail.canSyncAccurate ? [targets()[0]] : [],
      };
      return route.fulfill({
        json: {
          items: [row],
          total: 1,
          page: 1,
          pageSize: 25,
          summary: {
            review: 0,
            draft: detail.draft.status === 'DRAFT' ? 1 : 0,
            succeeded: detail.draft.status === 'SUCCEEDED' ? 1 : 0,
            processing: 0,
            attention: detail.draft.status === 'NEEDS_REVIEW' ? 1 : 0,
          },
        },
      });
    }
    return route.fallback();
  });
  return {
    ...f,
    checks,
    resolutions,
    saves,
    targetQueries,
    fail: () => {
      failResolve = true;
    },
    pause: () => {
      paused = new Promise((resolve) => {
        release = resolve;
      });
    },
    resume: () => {
      release?.();
      paused = undefined;
    },
  };
}

for (const mobile of [false, true])
  test(`a deleted receipt opens an editable recovery draft without automatically sending a payment (${mobile ? 'mobile' : 'desktop'})`, async ({
    page,
  }) => {
    const f = await fixture(page);
    await page.setViewportSize({ width: mobile ? 390 : 1500, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/easyrecap/penerimaan-penjualan');
    await page.getByRole('button', { name: 'Sync Accurate RC-ROUTING', exact: true }).click();
    await expect(page.getByText('Tidak tersinkron', { exact: true })).toHaveAttribute(
      'data-variant',
      'destructive',
    );
    expect(f.checks).toEqual(['route-receipt']);
    expect(f.resolutions).toEqual([]);
    await page.getByRole('button', { name: 'Edit & kirim ulang', exact: true }).click();
    const confirm = page.getByRole('alertdialog');
    await confirm.getByRole('button', { name: 'Batal', exact: true }).click();
    expect(f.resolutions).toEqual([]);
    await page.getByRole('button', { name: 'Edit & kirim ulang', exact: true }).click();
    await confirm.getByRole('button', { name: 'Buka draft untuk diedit', exact: true }).click();
    await expect(page).toHaveURL(/penerimaan-penjualan\/route-receipt$/);
    await expect(page.getByLabel('Catatan Finance', { exact: true })).toBeEditable();
    await selectOption(page.getByLabel('Bank dan metode pembayaran', { exact: true }), 'mapping');
    await page.getByLabel('Nominal sebelum fee', { exact: true }).fill('50000');
    await page
      .getByLabel('Referensi pembayaran', { exact: true })
      .fill('Finance corrected reference');
    await page.getByLabel('Catatan Finance', { exact: true }).fill('Finance corrected note');
    await page
      .getByRole('button', { name: 'Ubah tarif bank untuk penerimaan ini', exact: true })
      .click();
    const rate = page.getByRole('dialog', { name: 'Ubah tarif bank', exact: true });
    await rate.getByLabel('Tarif bank', { exact: true }).fill('1,8');
    await rate.getByRole('button', { name: 'Terapkan', exact: true }).click();
    await page.getByRole('button', { name: 'Simpan draft', exact: true }).click();
    await expect.poll(() => f.saves.length).toBe(1);
    expect(f.saves[0]).toMatchObject({
      inputAmount: 50000,
      rateOverrideBps: 180,
      paymentReference: 'Finance corrected reference',
      notes: 'Finance corrected note',
    });
    expect(f.writes.filter((path) => path.endsWith('/submit'))).toEqual([]);
    await expect(
      page.getByRole('button', { name: 'Sync Accurate RC-ROUTING', exact: true }),
    ).toHaveCount(0);
    await page.screenshot({
      path: `tmp/receipt-sync-edit-${mobile ? 'mobile' : 'desktop'}.png`,
      fullPage: true,
    });
    expect(f.errors).toEqual([]);
  });

test('bulk receipt Sync checks all filtered targets across pages and reports individual outcomes', async ({
  page,
}) => {
  const f = await fixture(page, ['MATCHED', 'MISSING', 'ERROR']);
  await page.goto('/easyrecap/penerimaan-penjualan');
  await page.getByLabel('Cari penerimaan', { exact: true }).fill('INV');
  await page.getByRole('button', { name: 'Sync Accurate', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: '3/3 penerimaan diperiksa' }),
  ).toBeVisible();
  expect(f.checks).toEqual(['route-receipt', 'other-1', 'other-2']);
  expect(f.targetQueries[0].searchParams.get('search')).toBe('INV');
  expect(f.resolutions).toEqual([]);
  expect(f.saves).toEqual([]);
});

test('bulk receipt Sync can stop after its current check and freezes filters while running', async ({
  page,
}) => {
  const f = await fixture(page, ['MATCHED', 'MISSING', 'MATCHED']);
  f.pause();
  await page.goto('/easyrecap/penerimaan-penjualan');
  await page.getByRole('button', { name: 'Sync Accurate', exact: true }).click();
  await expect(page.getByLabel('Cari penerimaan', { exact: true })).toBeDisabled();
  await expect.poll(() => f.checks.length).toBe(1);
  await page.getByRole('button', { name: 'Hentikan Sync', exact: true }).click();
  f.resume();
  await expect(
    page.getByRole('status').filter({ hasText: '1/3 penerimaan diperiksa' }),
  ).toBeVisible();
  expect(f.checks).toHaveLength(1);
  expect(f.resolutions).toEqual([]);
});

test('new receipt IDs require confirmation, while failed checks never offer resubmission', async ({
  page,
}) => {
  const f = await fixture(page, ['RELINK_REQUIRED']);
  await page.goto('/easyrecap/penerimaan-penjualan/route-receipt');
  await page.getByRole('button', { name: 'Sync Accurate RC-ROUTING', exact: true }).click();
  await page.getByRole('button', { name: 'Hubungkan ulang', exact: true }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'Hubungkan ulang', exact: true }).click();
  await expect(
    page
      .getByRole('region', { name: 'Detail penerimaan penjualan', exact: true })
      .getByText('Berhasil', { exact: true }),
  ).toBeVisible();
  expect(f.detail.draft.targetId).toBe('900');
  expect(f.resolutions).toHaveLength(1);
  expect(f.saves).toEqual([]);
  expect(f.writes.filter((path) => path.endsWith('/submit'))).toEqual([]);
});

test('a stale receipt recovery confirmation keeps the error visible and never opens a draft', async ({
  page,
}) => {
  const f = await fixture(page);
  f.fail();
  await page.goto('/easyrecap/penerimaan-penjualan');
  await page.getByRole('button', { name: 'Sync Accurate RC-ROUTING', exact: true }).click();
  await page.getByRole('button', { name: 'Edit & kirim ulang', exact: true }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'Buka draft untuk diedit', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('Jalankan Sync kembali');
  expect(f.detail.draft.status).toBe('NEEDS_REVIEW');
  expect(f.saves).toEqual([]);
});

test('an Accurate connection failure retains the last successful receipt and offers no edit action', async ({
  page,
}) => {
  const f = await fixture(page, ['ERROR']);
  await page.goto('/easyrecap/penerimaan-penjualan');
  await page.getByRole('button', { name: 'Sync Accurate RC-ROUTING', exact: true }).click();
  await expect(page.getByText('Gagal diperiksa', { exact: true })).toHaveAttribute(
    'data-variant',
    'warning',
  );
  await expect(page.getByText('Berhasil', { exact: true }).last()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit & kirim ulang', exact: true })).toHaveCount(
    0,
  );
  expect(f.detail.draft.status).toBe('SUCCEEDED');
  expect(f.resolutions).toEqual([]);
});
