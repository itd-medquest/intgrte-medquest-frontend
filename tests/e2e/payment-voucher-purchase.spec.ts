import { expect, test, type Page } from '@playwright/test';
import { paymentVoucherAPI } from '../helpers/payment-voucher-api';
import type { Voucher } from '../../src/features/payment-voucher/types';

function pv(): Voucher {
  return {
    id: 'pv-purchase',
    number: 'PV/NIS/2026/0001',
    referenceNumber: '0001',
    companyId: 'pt-real',
    department: 'Operasional',
    vendor: 'PT Vendor',
    invoiceNumber: 'INV-001',
    date: '2026-12-15',
    dueDate: '2026-12-30',
    description: 'Barang A',
    subtotal: 1000000,
    tax: 100000,
    total: 1080000,
    fileName: 'invoice.pdf',
    sourceKind: 'manual',
    requesterId: 'routing-user',
    requester: 'Routing User',
    status: 'checker',
    version: 1,
    createdAt: '2026-12-15T03:00:00Z',
    history: [],
    purchaseHeader: {
      formNumber: 'FORM-001',
      invoiceNumber: 'INV-001',
      date: '2026-12-15',
      paymentTerm: 'C.O.D',
      description: '',
    },
    descriptionRows: {
      recorded: [
        { id: 'item', description: 'Barang A', amount: 1000000 },
        { id: 'vat', description: 'PPN', amount: 100000 },
        { id: 'pph', description: 'PPH 23', amount: -20000 },
      ],
      paid: [],
    },
    approvals: (['requester', 'checker', 'head', 'director'] as const).map((role) => ({
      role,
      personId: 'routing-user',
      name: 'Routing User',
      status: role === 'requester' ? 'approved' : 'pending',
    })),
  };
}
async function pick(page: Page, label: string, title: string, choice: string) {
  await page.getByRole('button', { name: label, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: title, exact: true });
  await dialog.getByRole('button', { name: 'Pilih ' + choice, exact: true }).click();
  await expect(dialog).toBeHidden();
}
for (const mobile of [false, true])
  test(`Checked by reviews purchase mapping and can retry after Director (${mobile ? 'mobile dark' : 'desktop'})`, async ({
    page,
  }) => {
    const f = await paymentVoucherAPI(page);
    f.actor.role = 'viewer';
    f.actor.access = [{ workspace: 'recap', menus: ['pvApprovals'] }];
    f.state.directory = f.state.directory.filter((person) => person.role === 'checker');
    f.state.companies[0].name = 'PT Narwastu Indah Sejahtera';
    f.state.vouchers = [pv()];
    await page.setViewportSize({ width: mobile ? 390 : 1600, height: 1000 });
    await page.addInitScript(
      (theme) => localStorage.setItem('intgrte-theme', theme),
      mobile ? 'dark' : 'light',
    );
    await page.goto('/easyrecap/payment-voucher/approval?id=pv-purchase');
    await page.getByRole('tab', { name: 'Faktur Pembelian', exact: true }).click();
    await pick(page, 'Pilih pemasok Accurate', 'Pilih Pemasok Accurate', 'PT Vendor Accurate');
    await page.getByLabel('No. Form', { exact: true }).fill('147/PV-NIS/VIII/2026');
    await page.getByLabel('Tanggal invoice', { exact: true }).fill('2026-12-16');
    await page.getByLabel('No. Faktur pemasok', { exact: true }).fill('INV-001-CORRECTED');
    await pick(
      page,
      'Pilih syarat pembayaran Accurate',
      'Pilih Syarat pembayaran Accurate',
      'net 15',
    );
    await pick(
      page,
      'Pilih barang untuk Barang A',
      'Pilih Barang & Jasa Accurate',
      'Barang Accurate',
    );
    await page.getByLabel('Kuantitas Barang A', { exact: true }).fill('2');
    await page.getByLabel('Harga Barang A', { exact: true }).fill('500000');
    await expect(page.getByLabel('Keterangan', { exact: true })).toHaveValue(
      'NIS - Pembelian Barang Accurate - PT Vendor Accurate',
    );
    await page.getByRole('tab', { name: /Biaya Lainnya/ }).click();
    await pick(page, 'Pilih akun untuk PPN', 'Pilih Akun perkiraan Accurate', 'Input VAT NIS');
    await pick(page, 'Pilih akun untuk PPH 23', 'Pilih Akun perkiraan Accurate', 'PPh 23');
    await expect(page.getByLabel('Nominal PPH 23', { exact: true })).toHaveValue('-20.000');
    await page.getByRole('button', { name: 'Simpan pemeriksaan', exact: true }).click();
    await expect(page.getByLabel('No. Form', { exact: true })).toHaveValue('147/PV-NIS/VIII/2026');
    const saved = f.commands.find((command) => command.path.endsWith('/purchase'))!;
    expect(saved.body.review).toMatchObject({
      vendorId: 'vendor-1',
      paymentTerm: 'net 15',
      date: '2026-12-16',
      invoiceNumber: 'INV-001-CORRECTED',
    });
    expect(saved.body.review).toMatchObject({
      lines: expect.arrayContaining([
        expect.objectContaining({ rowId: 'pph', kind: 'expense', masterId: 'pph', quantity: 0 }),
        expect.objectContaining({ rowId: 'vat', kind: 'expense', masterId: 'vat', quantity: 0 }),
      ]),
    });
    const current = f.state.vouchers[0];
    current.status = 'ready';
    current.purchaseSync = { status: 'failed', error: 'Koneksi Accurate belum berhasil.' };
    current.approvals = current.approvals.map((step) => ({ ...step, status: 'approved' }));
    const signatures = JSON.stringify(current.approvals);
    await page.goto('/easyrecap/payment-voucher/approval');
    await page.getByRole('button', { name: 'Periksa Accurate', exact: true }).click();
    await page.getByRole('tab', { name: 'Faktur Pembelian', exact: true }).click();
    await expect(page.getByLabel('Tanggal invoice', { exact: true })).toBeDisabled();
    await expect(
      page.getByRole('tabpanel', { name: 'Faktur Pembelian', exact: true }).getByRole('alert'),
    ).toContainText('Koneksi Accurate');
    await page.screenshot({
      path: `tmp/pv-purchase-review-${mobile ? 'mobile-dark' : 'desktop'}.png`,
    });
    await page.getByRole('button', { name: 'Kirim ke Accurate', exact: true }).click();
    await expect(
      page.getByLabel('Sinkronisasi Accurate: Dalam proses', { exact: true }),
    ).toBeVisible();
    expect(JSON.stringify(f.state.vouchers[0].approvals)).toBe(signatures);
    expect(f.commands.filter((command) => command.path.endsWith('/decision'))).toEqual([]);
    expect(f.errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });

test('missing purchase fields have clear inline errors; expenses need no quantity and corrected fields can be saved', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  const voucher = pv();
  voucher.purchaseHeader!.formNumber = '';
  f.state.vouchers = [voucher];
  await page.goto('/easyrecap/payment-voucher/approval?id=pv-purchase');
  await page.getByRole('tab', { name: 'Faktur Pembelian', exact: true }).click();
  await page.getByRole('button', { name: 'Simpan pemeriksaan', exact: true }).click();
  const summary = page.getByRole('alert', { name: 'Data Faktur Pembelian belum lengkap' });
  await expect(summary).toContainText('Isi No. Form Faktur Pembelian.');
  await expect(summary).toContainText('Pilih pemasok dari Accurate.');
  await expect(summary).toContainText('Isi kuantitas lebih dari 0 untuk Barang A.');
  await expect(summary).toContainText('Pilih akun biaya Accurate untuk PPN.');
  await expect(summary).not.toContainText(
    /Too small|review\.|kuantitas lebih dari 0 untuk (PPN|PPH)/,
  );
  await expect(page.getByLabel('No. Form', { exact: true })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(page.getByLabel('Kuantitas Barang A', { exact: true })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  expect(f.commands).toEqual([]);
  await page.getByLabel('No. Form', { exact: true }).fill('FORM-CORRECTED');
  await pick(page, 'Pilih pemasok Accurate', 'Pilih Pemasok Accurate', 'PT Vendor Accurate');
  await pick(
    page,
    'Pilih barang untuk Barang A',
    'Pilih Barang & Jasa Accurate',
    'Barang Accurate',
  );
  await page.getByLabel('Kuantitas Barang A', { exact: true }).fill('2');
  await expect(page.getByLabel('No. Form', { exact: true })).toHaveAttribute(
    'aria-invalid',
    'false',
  );
  await page.getByRole('tab', { name: /Biaya Lainnya/ }).click();
  await expect(page.getByRole('spinbutton', { name: /Kuantitas/ })).toHaveCount(0);
  await pick(page, 'Pilih akun untuk PPN', 'Pilih Akun perkiraan Accurate', 'Input VAT NIS');
  await pick(page, 'Pilih akun untuk PPH 23', 'Pilih Akun perkiraan Accurate', 'PPh 23');
  await page.getByRole('tab', { name: /Barang & Jasa/ }).click();
  await page.getByLabel('Harga Barang A', { exact: true }).fill('500000');
  await expect(summary).toBeHidden();
  await page.getByRole('button', { name: 'Simpan pemeriksaan', exact: true }).click();
  await expect
    .poll(() => f.commands.filter((command) => command.path.endsWith('/purchase')).length)
    .toBe(1);
  expect(
    f.commands.find((command) => command.path.endsWith('/purchase'))?.body.review,
  ).toMatchObject({
    formNumber: 'FORM-CORRECTED',
    lines: expect.arrayContaining([
      expect.objectContaining({ rowId: 'vat', quantity: 0 }),
      expect.objectContaining({ rowId: 'pph', quantity: 0 }),
    ]),
  });
  expect(f.errors).toEqual([]);
});

for (const mobile of [false, true])
  test(`editable purchase rows update PV and unchanged saves are disabled; checker approval requires confirmation (${mobile ? 'mobile' : 'desktop'})`, async ({
    page,
  }) => {
    const f = await paymentVoucherAPI(page);
    f.state.companies[0].name = 'PT Narwastu Indah Sejahtera';
    f.state.vouchers = [pv()];
    await page.setViewportSize({ width: mobile ? 390 : 1600, height: 1000 });
    await page.goto('/easyrecap/payment-voucher/approval?id=pv-purchase');
    const approve = page.getByRole('button', { name: 'Tanda tangani & setujui', exact: true });
    const confirmation = page.getByRole('checkbox', {
      name: 'Saya telah memeriksa dan memastikan rincian PV serta Faktur Pembelian sudah sesuai.',
      exact: true,
    });
    await expect(approve).toBeDisabled();
    await expect(confirmation).toBeDisabled();
    await page.getByRole('tab', { name: 'Faktur Pembelian', exact: true }).click();
    await pick(page, 'Pilih pemasok Accurate', 'Pilih Pemasok Accurate', 'PT Vendor Accurate');
    await page.getByRole('button', { name: 'Hapus Barang A', exact: true }).click();
    await page.getByRole('button', { name: 'Tambah barang/jasa', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Pilih Barang & Jasa Accurate', exact: true })
      .getByRole('button', { name: 'Pilih Jasa Accurate', exact: true })
      .click();
    await page.getByLabel('Harga Jasa Accurate', { exact: true }).fill('500000');
    await expect(page.getByLabel('Kuantitas Jasa Accurate', { exact: true })).toHaveValue('1');
    await page.getByRole('tab', { name: /Biaya Lainnya/ }).click();
    await pick(page, 'Pilih akun untuk PPN', 'Pilih Akun perkiraan Accurate', 'Input VAT NIS');
    await page.getByLabel('Nominal PPN', { exact: true }).fill('120000');
    await page.getByRole('button', { name: 'Hapus PPH 23', exact: true }).click();
    await page.getByRole('button', { name: 'Tambah biaya', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Pilih Akun perkiraan Accurate', exact: true })
      .getByRole('button', { name: 'Pilih PPh 23', exact: true })
      .click();
    await page.getByLabel('Nominal PPh 23', { exact: true }).fill('-50000');
    const save = page.getByRole('button', { name: 'Simpan pemeriksaan', exact: true });
    await save.click();
    await expect(save).toBeDisabled();
    expect(f.state.vouchers[0].total).toBe(570000);
    expect(f.state.vouchers[0].descriptionRows?.recorded.map((row) => row.description)).toEqual([
      'Jasa Accurate',
      'PPN',
      'PPh 23',
    ]);
    await expect(confirmation).toBeEnabled();
    await confirmation.check();
    await expect(approve).toBeEnabled();
    await page.getByRole('tab', { name: /Biaya Lainnya/ }).click();
    await page.getByLabel('Nominal PPN', { exact: true }).fill('130000');
    await expect(save).toBeEnabled();
    await expect(confirmation).not.toBeChecked();
    await expect(approve).toBeDisabled();
    await page.getByLabel('Nominal PPN', { exact: true }).fill('120000');
    await expect(save).toBeDisabled();
    expect(f.commands.filter((command) => command.path.endsWith('/purchase'))).toHaveLength(1);
    await page.getByRole('tab', { name: 'Payment Voucher', exact: true }).click();
    await expect(
      page.getByRole('tabpanel', { name: 'Payment Voucher', exact: true }),
    ).toContainText(/570\.000/);
    await page.getByRole('tab', { name: 'Faktur Pembelian', exact: true }).click();
    await page.screenshot({
      path: `tmp/pv-editable-purchase-${mobile ? 'mobile' : 'desktop'}.png`,
    });
    await confirmation.check();
    await approve.click();
    const dialog = page.getByRole('dialog', { name: 'Tanda tangani pengajuan PV', exact: true });
    await expect(
      dialog.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }),
    ).toBeDisabled();
    await dialog.getByLabel('Saya telah memeriksa rincian dan menyetujui dokumen ini.').check();
    await dialog.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(f.commands.find((command) => command.path.endsWith('/decision'))?.body).toMatchObject({
      reviewed: true,
      purchaseRevision: 1,
    });
    expect(f.errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });

test('Checked by can select Accurate service items with no unit', async ({ page }) => {
  const f = await paymentVoucherAPI(page);
  f.state.vouchers = [pv()];
  await page.goto('/easyrecap/payment-voucher/approval?id=pv-purchase');
  await page.getByRole('tab', { name: 'Faktur Pembelian', exact: true }).click();
  await pick(page, 'Pilih barang untuk Barang A', 'Pilih Barang & Jasa Accurate', 'Jasa Accurate');
  await expect(page.getByLabel('Kuantitas Barang A', { exact: true })).toHaveValue('1');
  await page.getByLabel('Kuantitas Barang A', { exact: true }).fill('3');
  await pick(
    page,
    'Pilih barang untuk Barang A',
    'Pilih Barang & Jasa Accurate',
    'Barang Accurate',
  );
  await expect(page.getByLabel('Kuantitas Barang A', { exact: true })).toHaveValue('3');
  await pick(page, 'Pilih barang untuk Barang A', 'Pilih Barang & Jasa Accurate', 'Jasa Accurate');
  await expect(page.getByLabel('Kuantitas Barang A', { exact: true })).toHaveValue('3');
  await expect(page.getByLabel('Satuan Barang A', { exact: true })).toContainText(
    'Tanpa satuan (jasa)',
  );
  await expect(page.getByRole('cell').filter({ hasText: 'Jasa Accurate' })).toBeVisible();
  expect(f.errors).toEqual([]);
});

test('PV List shows unsynced PVs but only synced PVs can be selected', async ({ page }) => {
  const f = await paymentVoucherAPI(page);
  const source = pv();
  source.status = 'ready';
  source.approvals = source.approvals.map((step) => ({ ...step, status: 'approved' }));
  f.state.vouchers = [
    { ...source, id: 'pending', vendor: 'Pending Vendor', purchaseSync: { status: 'processing' } },
    { ...source, id: 'synced', vendor: 'Synced Vendor', purchaseSync: { status: 'synced' } },
  ];
  await page.goto('/easyrecap/payment-voucher/pv-list');
  await page.getByRole('tab', { name: 'PV siap disusun', exact: true }).click();
  await expect(
    page.getByLabel('Sinkronisasi Accurate: Dalam proses', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Buat PV List', exact: true }).click();
  await page.getByRole('button', { name: 'Tambah PV ke BCA', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Tambah PV ke BCA', exact: true });
  await expect(picker.getByRole('checkbox', { name: /Pilih Pending Vendor/ })).toBeDisabled();
  await expect(picker.getByRole('checkbox', { name: /Pilih Synced Vendor/ })).toBeEnabled();
  await picker
    .getByRole('checkbox', { name: 'Pilih semua PV pada halaman ini', exact: true })
    .click();
  await expect(picker.getByRole('checkbox', { name: /Pilih Synced Vendor/ })).toBeChecked();
  await expect(picker.getByRole('checkbox', { name: /Pilih Pending Vendor/ })).not.toBeChecked();
  expect(f.errors).toEqual([]);
});

test('OCR upload rejects different invoice numbers and accepts repeated numbers as distinct rows', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  await page.goto('/easyrecap/payment-voucher/pengajuan');
  await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
  await page.getByLabel('Pilih invoice vendor').setInputFiles(
    [1, 2].map((index) => ({
      name: `invoice-${index}.pdf`,
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF synthetic'),
    })),
  );
  const dialog = page.getByRole('dialog', { name: 'Konfirmasi Payment Voucher', exact: true });
  await expect(dialog.getByLabel('Description Recorded baris 1', { exact: true })).toHaveValue(
    'Pembelian alat 1',
  );
  await expect(dialog.getByLabel('Description Recorded baris 2', { exact: true })).toHaveValue(
    'Pembelian alat 2',
  );
  await dialog.getByLabel('No. Form Faktur Pembelian', { exact: true }).fill('FORM-MANUAL');
  await dialog.getByRole('button', { name: 'Simpan draft', exact: true }).click();
  expect(f.commands[0].body.purchaseHeader).toMatchObject({
    formNumber: 'FORM-MANUAL',
    invoiceNumber: 'INV-1',
    paymentTerm: 'C.O.D',
  });
  expect(f.commands[0].body.invoices).toHaveLength(2);
  let count = 0;
  await page.route('**/api/payment-vouchers/read-invoice', (route) =>
    route.fulfill({
      json: {
        sourceId: `different-${++count}`,
        invoices: [
          {
            vendor: 'Vendor',
            invoiceNumber: `DIFFERENT-${count}`,
            date: '2026-12-15',
            dueDate: '2026-12-30',
            description: 'Barang',
            subtotal: 100,
            tax: 0,
            paidTo: { name: 'Vendor', bank: '', accountNumber: '' },
            reading: { method: 'text', warnings: [] },
          },
        ],
      },
    }),
  );
  await page.goto('/easyrecap/payment-voucher/pengajuan');
  await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
  await page.getByLabel('Pilih invoice vendor').setInputFiles(
    [1, 2].map((index) => ({
      name: `different-${index}.pdf`,
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF synthetic'),
    })),
  );
  await expect(page.getByText(/Nomor invoice berbeda tidak dapat digabung/)).toBeVisible();
  expect(f.errors).toEqual([]);
});
