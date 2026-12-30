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
test('Accurate pagination only advances to a page with new choices', async ({ page }) => {
  const f = await paymentVoucherAPI(page);
  f.state.vouchers = [pv()];
  const requests: string[] = [];
  await page.route('**/api/payment-vouchers/purchase-masters?**', (route) => {
    const params = new URL(route.request().url()).searchParams;
    const query = params.get('search') ?? '';
    const number = Number(params.get('page'));
    requests.push(query + '/' + number);
    const total = query === 'full' ? 20 : query === 'more' ? 21 : 8;
    const items = Array.from({ length: total }, (_, i) => ({
      id: String(i),
      name: 'Term ' + (i + 1),
      code: String(i),
    })).slice((number - 1) * 20, number * 20);
    return route.fulfill({ json: { items, databaseId: 'database-1' } });
  });
  await page.goto('/easyrecap/payment-voucher/approval?id=pv-purchase');
  await page.getByRole('tab', { name: 'Module Accurate' }).click();
  await page.getByRole('button', { name: 'Pilih syarat pembayaran Accurate', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Pilih Syarat pembayaran Accurate' });
  const next = dialog.getByRole('button', { name: 'Berikutnya' });
  const prev = dialog.getByRole('button', { name: 'Sebelumnya' });
  const input = dialog.getByLabel('Cari nama atau kode');
  await expect(dialog.getByRole('listitem')).toHaveCount(8);
  await expect(next).toBeDisabled();
  await expect(prev).toBeDisabled();
  expect(requests.some((request) => request.endsWith('/2'))).toBe(false);
  await input.fill('more');
  await input.press('Enter');
  await expect(next).toBeEnabled();
  await next.click();
  await expect(dialog.getByRole('button', { name: 'Pilih Term 21', exact: true })).toBeVisible();
  await expect(next).toBeDisabled();
  expect(requests.filter((request) => request === 'more/2')).toHaveLength(1);
  await prev.click();
  await expect(next).toBeEnabled();
  await input.fill('full');
  await input.press('Enter');
  await expect.poll(() => requests.includes('full/2')).toBe(true);
  await expect(dialog.getByRole('listitem')).toHaveCount(20);
  await expect(next).toBeDisabled();
  await expect(prev).toBeDisabled();
});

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
    await page.getByRole('tab', { name: 'Module Accurate', exact: true }).click();
    const purchase = page.getByRole('tabpanel', { name: 'Module Accurate', exact: true });
    await expect(purchase).toContainText('PT Narwastu Indah Sejahtera / Rp');
    for (const label of ['Harga Barang A', 'Diskon Barang A']) {
      await expect(purchase.getByLabel(label, { exact: true }).locator('..')).toHaveText('Rp');
    }
    await pick(page, 'Pilih pemasok Accurate', 'Pilih Pemasok Accurate', 'PT Vendor Accurate');
    await page.getByLabel('No. Form', { exact: true }).fill('147/PV-NIS/VIII/2026');
    await page.getByLabel('Tanggal invoice', { exact: true }).click();
    await page.locator('button[data-day="16/12/2026"]').click();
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
    await expect(purchase.getByLabel('Nominal PPN', { exact: true }).locator('..')).toHaveText(
      'Rp',
    );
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
    await page.getByRole('tab', { name: 'Module Accurate', exact: true }).click();
    await expect(page.getByLabel('Tanggal invoice', { exact: true })).toBeDisabled();
    await expect(
      page.getByRole('tabpanel', { name: 'Module Accurate', exact: true }).getByRole('alert'),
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
  await expect(page.locator('h1')).toHaveText('Payment Voucher');
  await page.getByRole('tab', { name: 'Module Accurate', exact: true }).click();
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
    await page.getByRole('tab', { name: 'Module Accurate', exact: true }).click();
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
    await page.getByRole('tab', { name: 'Module Accurate', exact: true }).click();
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
  await page.getByRole('tab', { name: 'Module Accurate', exact: true }).click();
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
  await expect(page.getByRole('listitem').filter({ hasText: 'Jasa Accurate' })).toBeVisible();
  expect(f.errors).toEqual([]);
});

test('voucher tabs follow the outer corners and fit on mobile', async ({ page }) => {
  const f = await paymentVoucherAPI(page);
  f.state.vouchers = [{ ...pv(), number: 'PV/PT-MYLAB-PRIMA-INOVATIF/2026/0002' }];
  await page.goto('/easyrecap/payment-voucher/pengajuan?id=pv-purchase');
  await expect(page.locator('h1')).toHaveText('FORM-001');
  const tabs = page.getByRole('tablist', { name: 'Dokumen Payment Voucher' });
  const invoice = tabs.getByRole('tab', { name: 'Invoice sumber' });
  for (const width of [1470, 1280, 390, 320]) {
    await page.setViewportSize({ width, height: 810 });
    await invoice.hover();
    await page.evaluate(() => document.fonts.ready);
    const center = (element: HTMLElement | SVGElement) => {
      const box = element.getBoundingClientRect();
      return box.y + box.height / 2;
    };
    const back = page.getByRole('button', { name: 'Kembali ke Pengajuan PV' });
    const radius = (el: HTMLElement | SVGElement) =>
      Math.min(
        parseFloat(getComputedStyle(el).borderTopLeftRadius),
        el.getBoundingClientRect().height / 2,
      );
    expect(await tabs.evaluate(radius)).toBe(await back.evaluate(radius));
    const title = page.locator('.page-heading h1');
    const status = page.locator('.page-heading').getByText('Menunggu Checked by', { exact: true });
    const right = (el: HTMLElement | SVGElement) => el.getBoundingClientRect().right;
    const heading = page.locator('.page-heading');
    expect(Math.abs((await heading.evaluate(right)) - (await status.evaluate(right)))).toBeLessThan(
      2,
    );
    expect(await status.evaluate((el) => el.clientHeight)).toBeGreaterThanOrEqual(30);
    expect(await back.evaluate(center)).toBeGreaterThan(await status.evaluate(center));
    if (width >= 1280) {
      expect(
        Math.abs((await title.evaluate(center)) - (await status.evaluate(center))),
      ).toBeLessThan(2);
      expect(Math.abs((await tabs.evaluate(center)) - (await back.evaluate(center)))).toBeLessThan(
        2,
      );
    }
    expect(await tabs.evaluate((list) => list.scrollWidth <= list.clientWidth + 1)).toBe(true);
  }
  expect(
    await tabs.getByRole('tab').evaluateAll((buttons) =>
      buttons.map((button) => {
        const css = getComputedStyle(button);
        return [parseFloat(css.borderTopLeftRadius) > 0, parseFloat(css.borderTopRightRadius) > 0];
      }),
    ),
  ).toEqual([
    [true, false],
    [false, false],
    [false, true],
  ]);
  await invoice.focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.getByRole('tab', { name: 'Module Accurate' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

test('long purchase lines and Accurate choices stay readable across panel widths', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  const description = 'Project Jasa Keamanan Gedung Kantor dan Gudang untuk Periode Desember 2026';
  const voucher = pv();
  voucher.descriptionRows = {
    recorded: [
      { id: 'service', description, amount: 20691216 },
      { id: 'fee', description: 'Management Fee 8%', amount: 1655297 },
    ],
    paid: [],
  };
  f.state.vouchers = [voucher];
  const service = {
    id: 'long-service',
    code: 'JASA-KEAMANAN-AREA-PUSAT-01',
    name: 'Jasa pengamanan gedung, kantor, dan area parkir untuk seluruh cabang',
    itemType: 'SERVICE',
  };
  await page.route('**/api/payment-vouchers/purchase-masters?**', (route) =>
    route.fulfill({ json: { items: [service], databaseId: 'database-1' } }),
  );
  await page.setViewportSize({ width: 1470, height: 810 });
  await page.goto('/easyrecap/payment-voucher/approval?id=pv-purchase');
  await page.getByRole('tab', { name: 'Module Accurate', exact: true }).click();
  const lines = page.getByRole('list', { name: 'Barang Faktur Pembelian' });
  const dialog = page.getByRole('dialog', { name: 'Pilih Barang & Jasa Accurate' });
  await page.getByRole('button', { name: 'Tambah barang/jasa' }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(lines.getByRole('listitem')).toHaveCount(2);
  const first = lines.getByRole('listitem').first();
  const picker = first.getByRole('button', { name: `Pilih barang untuk ${description}` });
  await picker.click();
  await expect(dialog.getByText(description, { exact: true })).toBeVisible();
  const search = dialog.getByLabel('Cari nama atau kode');
  await search.fill(service.code);
  await search.press('Enter');
  await dialog.getByText(service.code, { exact: true }).click();
  await expect(picker).toContainText(service.name);
  await expect(first.getByLabel(`Harga ${description}`)).toHaveValue('20.691.216');
  await first.getByLabel(`Diskon ${description}`).fill('1000000');
  await expect(first).toContainText(/Rp\s*19\.691\.216/);
  const tabs = page.getByRole('tablist', { name: 'Rincian faktur pembelian' });
  const documentTabs = page.getByRole('tablist', { name: 'Dokumen Payment Voucher' });
  await expect(tabs).toHaveAttribute('data-variant', 'pill');
  for (const property of ['height', 'border-top-left-radius']) {
    const standard = await documentTabs.evaluate(
      (el, key) => getComputedStyle(el).getPropertyValue(key),
      property,
    );
    await expect(tabs).toHaveCSS(property, standard);
  }
  await expect(tabs.getByRole('tab')).toHaveCount(2);
  for (const width of [1470, 1600, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 810 });
    await page.evaluate(() => document.fonts.ready);
    await expect
      .poll(
        () =>
          tabs.evaluate((list) =>
            [list, ...list.querySelectorAll('[role="tab"]')].every(
              (el) =>
                el.scrollWidth <= el.clientWidth + 1 &&
                (el === list || getComputedStyle(el).whiteSpace === 'nowrap'),
            ),
          ),
        `Wrapped or clipped purchase tabs at ${width}px`,
      )
      .toBe(true);
    await expect
      .poll(
        () =>
          lines.evaluate((list) =>
            [list, ...list.querySelectorAll('input, textarea, button, [data-slot="select-value"]')]
              .filter(
                (el) =>
                  el.scrollWidth > el.clientWidth + 1 ||
                  (el instanceof HTMLTextAreaElement && el.scrollHeight > el.clientHeight + 1),
              )
              .map((el) => el.getAttribute('aria-label') ?? el.tagName),
          ),
        `Clipped controls at ${width}px`,
      )
      .toEqual([]);
    if (width === 1470 || width === 390)
      await first.screenshot({ path: `tmp/pv-purchase-lines-${width}.png` });
  }
  await picker.click();
  await expect(dialog.getByRole('button', { name: `Pilih ${service.name}` })).toHaveAttribute(
    'aria-current',
    'true',
  );
  await expect(dialog.getByText('Terpilih')).toBeVisible();
  await expect
    .poll(() => dialog.evaluate((node) => node.scrollWidth <= node.clientWidth))
    .toBe(true);
  await dialog.screenshot({ path: 'tmp/pv-purchase-picker-mobile.png' });
  await page.keyboard.press('Escape');
  await expect(picker).toBeFocused();
  expect(f.commands).toHaveLength(0);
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
  await dialog.getByLabel('No. Faktur / No. Form', { exact: true }).fill('FORM-MANUAL');
  await dialog.getByRole('button', { name: 'Simpan draft', exact: true }).click();
  await expect(dialog).toBeHidden();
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

test('final checker can return an unmapped purchase to the requester without editing', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  const voucher = pv();
  voucher.approvalFlow = 'checked-last';
  const [requester, checker, head, director] = voucher.approvals;
  voucher.approvals = [
    requester,
    { ...head, status: 'approved' },
    { ...director, status: 'approved' },
    checker,
  ];
  f.state.vouchers = [voucher];
  await page.goto('/easyrecap/payment-voucher/approval?id=pv-purchase');
  await expect(page.locator('#pv-checker-reviewed')).toBeDisabled();
  await page.getByRole('button', { name: 'Kembalikan', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Alasan pengembalian').fill('Nominal tidak sesuai invoice.');
  await dialog.getByRole('button', { name: 'Kembalikan ke Admin' }).click();
  await expect(dialog).toBeHidden();
  expect(f.commands.map((command) => command.path)).toEqual(['/vouchers/pv-purchase/decision']);
  expect(f.commands[0].body).toMatchObject({ role: 'checker', returned: true, reviewed: false });
  expect(voucher.status).toBe('returned');
  expect(voucher.purchaseSync).toBeUndefined();
});

test('Checked by switches to expense and checks an automatic number without losing the purchase draft', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  f.state.vouchers = [pv()];
  await page.route('**/api/payment-vouchers/purchase-masters?**kind=expense-number', (route) =>
    route.fulfill({ json: { latest: 'ER-007', estimate: 'ER-008' } }),
  );
  await page.goto('/easyrecap/payment-voucher/approval?id=pv-purchase');
  await page.getByRole('tab', { name: 'Module Accurate' }).click();
  await page.locator('#pv-target').click();
  await page.getByRole('option', { name: 'Pencatatan Beban' }).click();
  await expect(page.locator('#pv-due')).toHaveText('30 Des 2026');
  await expect(page.locator('#purchase-vendor')).toHaveCount(0);
  await page.getByLabel('Penomoran Accurate: Manual', { exact: true }).click();
  await page.getByRole('button', { name: 'Otomatis dari Accurate' }).click();
  await expect(page.getByText(/Estimasi ER-008/)).toBeVisible();
  await page.locator('#pv-target').click();
  await page.getByRole('option', { name: 'Faktur Pembelian' }).click();
  await expect(page.locator('#purchase-number')).toHaveValue('FORM-001');
});

test('payment uses a separate bank picker and preserves the static Accurate tab', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  f.state.vouchers = [pv()];
  await page.route('**/api/payment-vouchers/purchase-masters?**payable=bank**', (route) =>
    route.fulfill({ json: { items: [{ id: '32', code: '110001', name: 'Kas Operasional' }] } }),
  );
  await page.goto('/easyrecap/payment-voucher/approval?id=pv-purchase');
  const tab = page.getByRole('tab', { name: 'Module Accurate' });
  await tab.click();
  const choose = async (name: string) => {
    await page.locator('#pv-target').click();
    await page.getByRole('option', { name, exact: true }).click();
  };
  await choose('Kas & Bank - Pembayaran');
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#pv-due, #purchase-vendor, #pv-payable')).toHaveCount(0);
  await page.locator('#pv-payee').fill('Staff');
  await page.locator('#pv-bank').click();
  await page
    .getByText(/Kas Operasional/)
    .first()
    .click();
  await expect(page.locator('#pv-bank')).toContainText('Kas Operasional');
  await choose('Pencatatan Beban');
  await expect(page.locator('#pv-payable')).not.toContainText('Kas Operasional');
  await choose('Kas & Bank - Pembayaran');
  await expect(page.locator('#pv-payee')).toHaveValue('Staff');
  await choose('Faktur Pembelian');
  await expect(page.locator('#purchase-number')).toHaveValue('FORM-001');
  await choose('Kas & Bank - Pembayaran');
  await page.locator('#purchase-number').fill('PAY-001');
  await pick(page, 'Pilih akun untuk Barang A', 'Pilih Akun perkiraan Accurate', 'Input VAT NIS');
  await pick(page, 'Pilih akun untuk PPN', 'Pilih Akun perkiraan Accurate', 'Input VAT NIS');
  await pick(page, 'Pilih akun untuk PPH 23', 'Pilih Akun perkiraan Accurate', 'PPh 23');
  await page.getByRole('button', { name: 'Simpan pemeriksaan', exact: true }).click();
  await expect
    .poll(() => f.commands.at(-1)?.body.review)
    .toMatchObject({
      destination: 'payment',
      bankId: '32',
      payee: 'Staff',
      formNumber: 'PAY-001',
    });
});
test('NIS purchase only shows the invoice date without custom fields', async ({ page }) => {
  const f = await paymentVoucherAPI(page);
  f.state.companies[0].name = 'PT Narwastu Indah Sejahtera';
  f.state.vouchers = [pv()];
  await page.goto('/easyrecap/payment-voucher/approval?id=pv-purchase');
  await page.getByRole('tab', { name: 'Module Accurate' }).click();
  await expect(page.getByText('Info Tambahan Accurate')).toHaveCount(0);
  await expect(page.locator('#pv-numeric-1, #pv-date-1')).toHaveCount(0);
  await page.locator('#purchase-date').click();
  await page.locator('button[data-day="28/12/2026"]').click();
  await expect(page.locator('#purchase-date')).toHaveText('28 Des 2026');
  await page.getByLabel('Penomoran Accurate: Manual').click();
  await page.getByRole('button', { name: 'Otomatis dari Accurate' }).click();
  await expect(page.locator('#purchase-number')).not.toBeEditable();
  await page.getByLabel('Penomoran Accurate: Otomatis').click();
  await page.getByRole('button', { name: 'Manual', exact: true }).click();
  await expect(page.locator('#purchase-number')).toHaveValue('FORM-001');
});

test('guided Accurate review reflects the open tab and shows search examples', async ({ page }) => {
  const f = await paymentVoucherAPI(page);
  f.state.vouchers = [pv()];
  await page.goto('/easyrecap/payment-voucher/approval?id=pv-purchase');
  await page.getByRole('tab', { name: 'Module Accurate' }).click();
  await page.getByRole('button', { name: 'Panduan halaman' }).click();
  const guide = page.locator('dialog[open]');
  await expect(guide).toContainText('Periksa setiap tab');
  await guide.getByRole('button', { name: 'Lanjut' }).click();
  await expect(guide).toContainText('Tujuan pencatatan');
  await guide.getByRole('button', { name: 'Lewati' }).click();
  await page.getByRole('button', { name: 'Pilih syarat pembayaran Accurate', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Pilih Syarat pembayaran Accurate' });
  await picker.getByRole('button', { name: 'Panduan halaman' }).click();
  await expect(guide).toContainText('Contoh: net 30');
  await guide.getByRole('button', { name: 'Lewati' }).click();
  await expect(picker).toBeVisible();
  expect(f.commands).toHaveLength(0);
});

test('voucher slider follows the active tab and stays clear of tracking', async ({ page }) => {
  const f = await paymentVoucherAPI(page);
  f.state.vouchers = [pv()];
  await page.setViewportSize({ width: 1710, height: 900 });
  await page.goto('/easyrecap/payment-voucher/pengajuan?id=pv-purchase');
  const next = page.getByRole('button', { name: 'Tampilkan invoice sumber' });
  const previous = page.getByRole('button', { name: 'Tampilkan Payment Voucher' });
  const tabs = page.getByRole('tablist', { name: 'Dokumen Payment Voucher' });
  const panel = page.getByRole('tabpanel', { name: 'Payment Voucher' });
  await expect(next).toBeInViewport();
  const button = (await next.boundingBox())!;
  const sheet = (await panel.boundingBox())!;
  const aside = (await page
    .locator('aside')
    .filter({ hasText: 'Tracking persetujuan' })
    .boundingBox())!;
  expect(button.width).toBeGreaterThanOrEqual(44);
  expect(button.x).toBeGreaterThan(sheet.x + sheet.width);
  expect(button.x + button.width).toBeLessThan(aside.x);
  await panel.evaluate((el) => el.scrollIntoView({ block: 'end', behavior: 'instant' }));
  await expect(next).toBeInViewport();
  await next.click();
  await expect(tabs.getByRole('tab', { name: 'Invoice sumber' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.locator('#pv-source-selected')).toBeInViewport();
  await previous.click();
  await expect(panel).toBeInViewport();
  await tabs.getByRole('tab', { name: 'Module Accurate' }).click();
  await expect(next).toBeHidden();
  await expect(previous).toBeHidden();
  await page.setViewportSize({ width: 390, height: 810 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await tabs.getByRole('tab', { name: 'Invoice sumber' }).click();
  await previous.click();
  await expect(panel).toHaveCSS('transition-duration', '0s');
  await expect(next).toBeVisible();
});
