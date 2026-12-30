import { expect, test } from '@playwright/test';
import { paymentVoucherAPI } from '../helpers/payment-voucher-api';
import { selectOption } from '../helpers/select-option';
import type { Voucher } from '../../src/features/payment-voucher/types';
import type { Currency } from '../../src/features/payment-voucher/lib/currency';

function ready(id: string, total: number, currency: Currency = 'IDR'): Voucher {
  return {
    id,
    number: `PV/OP/2026/${id}`,
    referenceNumber: id,
    companyId: 'pt-real',
    department: 'Operasional',
    currency,
    total,
    subtotal: total,
    tax: 0,
    vendor: `Vendor ${id}`,
    invoiceNumber: `INV-${id}`,
    date: '2026-12-01',
    dueDate: '2026-12-20',
    description: `Pembayaran jasa ${id}`,
    requesterId: 'routing-user',
    requester: 'Routing User',
    status: 'ready',
    purchaseSync: { status: 'synced' },
    version: 1,
    createdAt: '2026-12-01T03:00:00Z',
    fileName: 'invoice.pdf',
    sourceKind: 'manual',
    history: [],
    paidTo: { name: 'Penerima Operasional', bank: 'Bank Tujuan Lain', accountNumber: '0012345678' },
    approvals: (['requester', 'checker', 'head', 'director'] as const).map((role) => ({
      role,
      personId: 'routing-user',
      name: 'Routing User',
      status: 'approved',
      at: '2026-12-07T10:00:00Z',
    })),
  };
}

for (const mobile of [false, true])
  test(`large PV selector retains cross-page selection, manual bank grouping and mixed-currency totals through create/revise (${mobile ? 'mobile' : 'desktop'})`, async ({
    page,
  }) => {
    const f = await paymentVoucherAPI(page);
    await page.setViewportSize({ width: mobile ? 390 : 1600, height: 1000 });
    f.state.vouchers = [
      ...Array.from({ length: 27 }, (_, index) => ready(`p${index + 1}`, (index + 1) * 1000)),
      ready('usd1', 212.1, 'USD'),
      ready('usd2', 212, 'USD'),
      ready('eur1', 30.45, 'EUR'),
      ready('gbp1', 40.12, 'GBP'),
      ready('cny1', 1234.56, 'CNY'),
    ];
    await page.goto('/easyrecap/payment-voucher/pv-list');
    await page.getByRole('button', { name: 'Buat PV List', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Buat PV List', exact: true });
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box!.width).toBeGreaterThan(mobile ? 350 : 1500);
    await dialog.getByRole('button', { name: 'Tambah PV ke BCA', exact: true }).click();
    let picker = page.getByRole('dialog', { name: 'Tambah PV ke BCA', exact: true });
    let selector = picker.getByLabel('Pemilihan PV', { exact: true });
    let choices = selector.getByRole('table', { name: 'Pilihan PV', exact: true });
    await expect(choices.locator('tbody tr')).toHaveCount(10);
    await choices
      .getByRole('checkbox', { name: 'Pilih Vendor p1 / PV/OP/2026/p1', exact: true })
      .check();
    await selector.getByRole('button', { name: 'Pilihan PV: berikutnya', exact: true }).click();
    await expect(
      choices.getByRole('checkbox', { name: 'Pilih Vendor p12 / PV/OP/2026/p12', exact: true }),
    ).toBeVisible();
    const currencyFilter = selector.getByLabel('Mata uang', { exact: true });
    await selectOption(currencyFilter, 'IDR');
    await expect(currencyFilter).toHaveText('Rp');
    await selectOption(currencyFilter, 'CNY');
    await expect(choices.locator('tbody tr')).toHaveCount(1);
    await choices
      .getByRole('checkbox', { name: 'Pilih semua PV pada halaman ini', exact: true })
      .check();
    await selectOption(currencyFilter, 'USD');
    await choices
      .getByRole('checkbox', { name: 'Pilih semua PV pada halaman ini', exact: true })
      .check();
    await selectOption(selector.getByLabel('Mata uang', { exact: true }), 'all');
    await selectOption(selector.getByLabel('Status pilihan', { exact: true }), 'selected');
    await expect(choices.locator('tbody tr')).toHaveCount(4);
    await selector.screenshot({
      path: 'tmp/pv-large-selector-' + (mobile ? 'mobile' : 'desktop') + '.png',
    });
    await picker.getByRole('button', { name: 'Simpan', exact: true }).click();
    await expect(picker).toBeHidden();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Tambah PV ke BNI', exact: true }).click();
    picker = page.getByRole('dialog', { name: 'Tambah PV ke BNI', exact: true });
    selector = picker.getByLabel('Pemilihan PV', { exact: true });
    choices = selector.getByRole('table', { name: 'Pilihan PV', exact: true });
    await selector.getByLabel('Cari PV', { exact: true }).fill('INV-p12');
    await choices
      .getByRole('checkbox', { name: 'Pilih Vendor p12 / PV/OP/2026/p12', exact: true })
      .check();
    await picker.getByRole('button', { name: 'Batal', exact: true }).click();
    await expect(dialog.getByRole('table', { name: 'PV List BNI', exact: true })).not.toContainText(
      '12.000',
    );
    await dialog.getByRole('button', { name: 'Tambah PV ke BNI', exact: true }).click();
    picker = page.getByRole('dialog', { name: 'Tambah PV ke BNI', exact: true });
    selector = picker.getByLabel('Pemilihan PV', { exact: true });
    await selector.getByLabel('Cari PV', { exact: true }).fill('INV-p1');
    await expect(
      selector.getByRole('checkbox', { name: 'Pilih Vendor p1 / PV/OP/2026/p1', exact: true }),
    ).toHaveCount(0);
    await selector
      .getByRole('checkbox', { name: 'Pilih Vendor p12 / PV/OP/2026/p12', exact: true })
      .check();
    await picker.getByRole('button', { name: 'Simpan', exact: true }).click();
    const bca = dialog.getByRole('table', { name: 'PV List BCA', exact: true });
    const bni = dialog.getByRole('table', { name: 'PV List BNI', exact: true });
    await expect(
      bca.getByRole('row').filter({ hasText: 'Total Chinese Yuan (CNY)' }),
    ).toContainText(/CNY\s*1\.234,56/);
    await expect(bca.getByRole('row').filter({ hasText: 'Total Dollar AS' })).toContainText(
      '424,10',
    );
    await expect(bca.getByRole('row').filter({ hasText: 'Total Rupiah (Rp)' })).toContainText(
      /Rp\s*1\.000/,
    );
    await expect(bni.getByRole('row').filter({ hasText: 'Total Rupiah' })).toContainText('12.000');
    await expect(bca.locator('tbody td[rowspan="2"]')).toContainText('424,10');
    await expect(bca).toContainText('Bank Tujuan Lain');
    await expect(bca).toContainText('7 Des 2026');
    for (const name of ['Prepared By', 'Acknowledge By', 'Approved By'])
      await expect(dialog.getByLabel(name, { exact: true })).toHaveCount(1);
    await dialog.screenshot({
      path: 'tmp/pv-list-builder-' + (mobile ? 'mobile' : 'desktop') + '.png',
    });
    expect(f.commands).toHaveLength(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );

    await dialog
      .getByRole('button', { name: 'Tanda tangani & ajukan PV List', exact: true })
      .click();
    await expect(dialog).toBeHidden();
    expect(f.commands.at(-1)?.body.fundingBanks).toEqual({
      p1: 'BCA',
      p12: 'BNI',
      usd1: 'BCA',
      usd2: 'BCA',
      cny1: 'BCA',
    });
    await expect(page).toHaveURL(/\?id=/);
    await page.reload();
    await expect(page.getByRole('table', { name: 'PV List BCA', exact: true })).toContainText(
      '424,10',
    );
    f.state.lists[0].status = 'returned';
    await page.reload();
    await page.getByRole('button', { name: 'Revisi PV List', exact: true }).click();
    const revision = page.getByRole('dialog', { name: 'Revisi PV List', exact: true });
    await expect(revision.getByRole('table', { name: 'PV List BCA', exact: true })).toContainText(
      'PV/OP/2026/p1',
    );
    await revision
      .getByRole('button', { name: 'Hapus PV/OP/2026/p1 dari BCA', exact: true })
      .click();
    await expect(
      revision.getByRole('table', { name: 'PV List BCA', exact: true }),
    ).not.toContainText('PV/OP/2026/p1');
    expect(f.state.vouchers.some((voucher) => voucher.id === 'p1')).toBe(true);
    await revision.getByRole('button', { name: 'Tambah PV ke BNI', exact: true }).click();
    const move = page.getByRole('dialog', { name: 'Tambah PV ke BNI', exact: true });
    await move.getByLabel('Cari PV', { exact: true }).fill('INV-p1');
    await move
      .getByRole('checkbox', { name: 'Pilih Vendor p1 / PV/OP/2026/p1', exact: true })
      .check();
    await move.getByRole('button', { name: 'Simpan', exact: true }).click();
    await revision
      .getByRole('button', { name: 'Tanda tangani & ajukan PV List', exact: true })
      .click();
    await expect(revision).toBeHidden();
    expect(f.state.lists[0].fundingBanks?.p1).toBe('BNI');
    await expect(
      page
        .getByRole('table', { name: 'PV List BNI', exact: true })
        .getByRole('row')
        .filter({ hasText: 'Total Rupiah' }),
    ).toContainText('13.000');
    expect(f.errors).toEqual([]);
  });

for (const code of ['USD', 'CNY'] as const)
  test(`upload rejects mixed invoice currencies and a ${code} PV keeps decimals through draft reload`, async ({
    page,
  }) => {
    const f = await paymentVoucherAPI(page);
    let mixed = true;
    await page.route('**/api/payment-vouchers/read-invoice', async (route) =>
      route.fulfill({
        json: {
          sourceId: 'currency-source',
          pageCount: 2,
          invoices: [code, mixed ? 'IDR' : code].map((currency, index) => ({
            currency,
            vendor: 'Vendor US',
            invoiceNumber: `${code}-001`,
            date: '2026-12-08',
            dueDate: '2026-12-25',
            description: `Subscription ${index + 1}`,
            subtotal: currency === 'IDR' ? 1000 : 212.1,
            tax: 0,
            items: [
              {
                description: `Subscription ${index + 1}`,
                amount: currency === 'IDR' ? 1000 : 212.1,
              },
            ],
            paidTo: { name: 'Vendor US', bank: 'Bank US', accountNumber: '0012345678' },
            reading: { method: 'text', warnings: [] },
          })),
        },
      }),
    );
    await page.goto('/easyrecap/payment-voucher/pengajuan');
    await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
    const file = {
      name: 'foreign.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF synthetic'),
    };
    await page.getByLabel('Pilih invoice vendor').setInputFiles(file);
    await expect(
      page.getByRole('dialog').getByRole('alert').filter({ hasText: 'Invoice berbeda mata uang' }),
    ).toContainText('berbeda mata uang tidak dapat digabung');
    expect(f.commands).toHaveLength(0);
    mixed = false;
    await page.getByLabel('Pilih invoice vendor').setInputFiles(file);
    const dialog = page.getByRole('dialog', { name: 'Konfirmasi Payment Voucher', exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Mata uang PV', { exact: true })).toContainText(code);
    await expect(dialog.getByRole('table', { name: 'Deskripsi dan amount PV' })).toContainText(
      '424,20',
    );
    await dialog.getByRole('button', { name: 'Simpan draft', exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(f.commands[0].body.invoices).toEqual(
      expect.arrayContaining([expect.objectContaining({ currency: code, subtotal: 212.1 })]),
    );
    await expect(page).toHaveURL(/\?id=/);
    await page.reload();
    const doc = page.getByRole('article', { name: 'Dokumen PV/OP/2026/0001', exact: true });
    await expect(doc).toContainText(code);
    await expect(doc).toContainText('424,20');
    if (code === 'CNY') await expect(doc).toContainText('yuan dan dua puluh fen');
    await expect(doc).not.toContainText('rupiah');
    expect(f.errors).toEqual([]);
  });

test('guided PV picker stays inside the nested modal', async ({ page }) => {
  const f = await paymentVoucherAPI(page);
  f.state.vouchers = [ready('1', 150000)];
  await page.goto('/easyrecap/payment-voucher/pv-list');
  await page.getByRole('button', { name: 'Buat PV List', exact: true }).click();
  const list = page.getByRole('dialog', { name: 'Buat PV List', exact: true });
  await list.getByRole('button', { name: 'Tambah PV ke BCA' }).click();
  const picker = page.getByRole('dialog', { name: 'Tambah PV ke BCA' });
  await picker.getByRole('button', { name: 'Panduan halaman' }).click();
  const guide = page.locator('dialog[open]');
  await expect(guide).toContainText('Cari PV');
  await guide.getByRole('button', { name: 'Lanjut' }).click();
  await expect(guide).toContainText('Mata uang');
  await page.keyboard.press('Escape');
  await expect(picker).toBeVisible();
  await picker.getByRole('button', { name: 'Batal' }).click();
  await expect(list).toBeVisible();
  expect(f.commands).toHaveLength(0);
});
