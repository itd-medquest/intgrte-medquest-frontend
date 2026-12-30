import { expect, test } from '@playwright/test';
import { paymentVoucherAPI } from '../helpers/payment-voucher-api';

for (const mobile of [false, true])
  test(`PV confirmation keeps its footer flush and supports inline accounting (${mobile ? 'mobile' : 'desktop'})`, async ({
    page,
  }) => {
    const f = await paymentVoucherAPI(page);
    f.state.nextReferences = { 'pt-real': '0001' };
    await page.setViewportSize({ width: mobile ? 390 : 1600, height: mobile ? 844 : 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/easyrecap/payment-voucher/pengajuan');
    const submenu = page.getByRole('navigation', { name: 'Submenu Payment Voucher', exact: true });
    if (!mobile) await expect(submenu.locator('a svg')).toHaveCount(0);
    await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
    await page.getByLabel('Pilih invoice vendor').setInputFiles({
      name: 'invoice.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF synthetic'),
    });
    const dialog = page.getByRole('dialog', { name: 'Konfirmasi Payment Voucher', exact: true });
    const paper = dialog.getByRole('article', { name: 'Dokumen Pengajuan baru', exact: true });
    const reference = paper.getByLabel('Reference Number 0001', { exact: true });
    await expect(reference).toBeVisible();
    await expect(reference.locator(':scope > span')).toHaveCount(4);
    const descriptions = paper.getByRole('table', { name: 'Deskripsi dan amount PV', exact: true });
    await expect(descriptions.getByLabel(/^Description Recorded baris/)).toHaveCount(5);
    await expect(descriptions.getByLabel(/^Description Paid baris/)).toHaveCount(5);
    await expect(
      descriptions.getByLabel('Description Recorded baris 1', { exact: true }),
    ).toHaveValue('Pembelian alat 1');
    await expect(descriptions.getByLabel('Amount Paid baris 1', { exact: true })).toHaveValue('');
    await descriptions
      .getByLabel('Description Recorded baris 1', { exact: true })
      .fill('Pembayaran tahap pertama');
    await descriptions.getByLabel('Amount Recorded baris 1', { exact: true }).fill('700000');
    await descriptions
      .getByLabel('Description Paid baris 1', { exact: true })
      .fill('Pelunasan pembayaran');
    const paidAmount = descriptions.getByLabel('Amount Paid baris 1', { exact: true });
    await paidAmount.fill('250000');
    await expect(dialog.getByText(/Total PV Rp.*berbeda dari total invoice sumber/)).toHaveCount(0);
    await paidAmount.fill('300000');
    await expect(dialog.getByText(/Total PV Rp.*berbeda dari total invoice sumber/)).toHaveCount(0);
    await descriptions.getByRole('button', { name: 'Tambah baris Recorded', exact: true }).click();
    await descriptions
      .getByLabel('Description Recorded baris 6', { exact: true })
      .fill('Catatan tambahan bebas');
    await descriptions.getByRole('button', { name: 'Hapus baris Recorded 6', exact: true }).click();
    await expect(descriptions.getByLabel(/^Description Recorded baris/)).toHaveCount(5);
    await expect(descriptions.getByRole('button', { name: /^Hapus baris/ })).toHaveCount(0);
    await descriptions.getByRole('button', { name: 'Tambah baris Paid', exact: true }).click();
    await descriptions.getByRole('button', { name: 'Hapus baris Paid 6', exact: true }).click();
    await expect(descriptions.getByLabel(/^Description Paid baris/)).toHaveCount(5);
    await descriptions.getByRole('button', { name: 'Tambah baris Recorded', exact: true }).click();
    await descriptions
      .getByLabel('Description Recorded baris 6', { exact: true })
      .fill('Catatan tambahan bebas');
    const account = dialog.getByLabel('Chart of Account baris 1', { exact: true });
    await account.fill('Beban operasional');
    await dialog.getByLabel('Reference baris 1', { exact: true }).fill('REF-777');
    await dialog.getByLabel('Debit baris 1', { exact: true }).fill('125000');
    await dialog.getByLabel('Recorded Number', { exact: true }).fill('REC-777');
    await dialog.getByLabel('Outgoing Number', { exact: true }).fill('OUT-777');
    await dialog.getByLabel('Entry by Recorded', { exact: true }).fill('Admin');
    await dialog.getByLabel('Entry by Paid', { exact: true }).fill('Finance');
    await dialog.getByLabel('Received by', { exact: true }).fill('Penerima Vendor');
    expect(await account.evaluate((element) => getComputedStyle(element).borderRadius)).toBe('0px');
    const debit = dialog.getByLabel('Debit baris 1', { exact: true });
    expect(
      await debit.evaluate(
        (element) => getComputedStyle(element.closest('[data-slot="input-group"]')!).borderRadius,
      ),
    ).toBe('0px');
    await account.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `tmp/pv-feedback-edit-${mobile ? 'mobile' : 'desktop'}.png` });
    await dialog.getByRole('button', { name: 'Lihat tampilan akhir', exact: true }).click();
    await descriptions.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `tmp/pv-free-rows-${mobile ? 'mobile' : 'desktop'}.png` });
    await expect(paper.getByLabel('Bank dipilih', { exact: true }).locator('svg')).toHaveCount(1);
    await expect(paper).not.toContainText('â');
    const footer = dialog.getByRole('group', {
      name: 'Aksi konfirmasi Payment Voucher',
      exact: true,
    });
    const dialogBox = await dialog.boundingBox();
    const footerBox = await footer.boundingBox();
    expect(
      Math.abs(footerBox!.y + footerBox!.height - dialogBox!.y - dialogBox!.height),
    ).toBeLessThanOrEqual(2);
    await footer
      .getByRole('button', { name: 'Simpan draft', exact: true })
      .scrollIntoViewIfNeeded();
    await page.screenshot({ path: `tmp/pv-feedback-${mobile ? 'mobile' : 'desktop'}.png` });
    await footer.getByRole('button', { name: 'Simpan draft', exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(f.commands[0].body.finance).toMatchObject({
      recordedNumber: 'REC-777',
      outgoingNumber: 'OUT-777',
      entryRecorded: 'Admin',
      entryPaid: 'Finance',
      receivedBy: 'Penerima Vendor',
      accounts: expect.arrayContaining([
        expect.objectContaining({
          account: 'Beban operasional',
          reference: 'REF-777',
          debit: 125000,
          credit: 0,
        }),
      ]),
    });
    expect(f.commands[0].body.descriptionRows).toMatchObject({
      recorded: expect.arrayContaining([
        expect.objectContaining({ description: 'Pembayaran tahap pertama', amount: 700000 }),
        expect.objectContaining({ description: 'Catatan tambahan bebas', amount: null }),
      ]),
      paid: expect.arrayContaining([
        expect.objectContaining({ description: 'Pelunasan pembayaran', amount: 300000 }),
      ]),
    });
    expect(f.commands[0].body.invoices).toEqual(
      expect.arrayContaining([expect.objectContaining({ subtotal: 1000000 })]),
    );
    await expect(page).toHaveURL(/id=pv-real/);
    await page.reload();
    await expect(
      page.getByRole('article', { name: 'Dokumen PV/OP/2026/0001', exact: true }),
    ).toContainText('REC-777');
    await expect(
      page.getByRole('article', { name: 'Dokumen PV/OP/2026/0001', exact: true }),
    ).toContainText('Pelunasan pembayaran');
    if (!mobile) {
      await page.getByRole('button', { name: 'Ciutkan sidebar', exact: true }).click();
      await page.getByRole('button', { name: 'Payment Voucher', exact: true }).click();
      await expect(
        page.getByRole('menuitem', { name: 'Pengajuan PV', exact: true }).locator('svg'),
      ).toHaveCount(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    expect(f.errors).toEqual([]);
  });

test('attachment shortcut preserves invoice rows and manual edits without starting another OCR', async ({
  page,
}) => {
  await paymentVoucherAPI(page);
  await page.goto('/easyrecap/payment-voucher/pengajuan');
  await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
  const file = (name: string) => ({
    name,
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF synthetic'),
  });
  await page.route('**/api/payment-vouchers/attachments', (route) =>
    route.fulfill({ json: { name: 'two.pdf', sourceId: 'attachment-1' } }),
  );
  await page.getByLabel('Pilih invoice vendor').setInputFiles(file('one.pdf'));
  const dialog = page.getByRole('dialog', { name: 'Konfirmasi Payment Voucher', exact: true });
  await dialog
    .getByLabel('Description Recorded baris 1', { exact: true })
    .fill('Deskripsi manual tetap');
  await dialog.getByLabel('Description Paid baris 1', { exact: true }).fill('Catatan Paid tetap');
  await dialog.getByRole('button', { name: 'Tambah Lampiran' }).click();
  const target = dialog.getByRole('button', { name: 'Unggah lampiran tambahan' });
  await expect(target).toBeFocused();
  await expect(target).toBeInViewport();
  await expect(dialog.getByRole('heading', { name: 'Konfirmasi Payment Voucher' })).toBeInViewport({
    ratio: 1,
  });
  await expect(dialog.getByRole('button', { name: 'Tutup', exact: true })).toBeInViewport({
    ratio: 1,
  });
  await dialog.getByLabel('Lampiran tambahan (opsional)').setInputFiles(file('two.pdf'));
  await expect(dialog.getByLabel('Lihat two.pdf')).toBeVisible();
  await expect(dialog.getByLabel('Description Recorded baris 2', { exact: true })).toHaveValue('');
  await expect(dialog.getByLabel('Description Recorded baris 1', { exact: true })).toHaveValue(
    'Deskripsi manual tetap',
  );
  await expect(dialog.getByLabel('Description Paid baris 1', { exact: true })).toHaveValue(
    'Catatan Paid tetap',
  );
  await expect(dialog.getByLabel(/^Description Recorded baris/)).toHaveCount(5);
});

test('multiple bank accounts require a choice, keep leading zeros and persist the selected recipient on draft reload', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  const accounts = [
    { name: 'Vendor Operasional', bank: 'BCA', accountNumber: '0012345678' },
    { name: 'Vendor Operasional', bank: 'MANDIRI', accountNumber: '0098765432' },
  ];
  await page.route('**/api/payment-vouchers/read-invoice', (route) =>
    route.fulfill({
      json: {
        sourceId: 'source-multi',
        invoices: [
          {
            vendor: 'Vendor Operasional',
            invoiceNumber: 'INV-MULTI',
            date: '2026-12-08',
            dueDate: '2026-12-25',
            description: 'Pembelian alat',
            subtotal: 1000000,
            tax: 0,
            paidTo: accounts[0],
            paymentAccounts: accounts,
            reading: { method: 'text', warnings: [] },
          },
        ],
      },
    }),
  );
  await page.goto('/easyrecap/payment-voucher/pengajuan');
  await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
  await page.getByLabel('Pilih invoice vendor').setInputFiles({
    name: 'multi.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF synthetic'),
  });
  const dialog = page.getByRole('dialog', { name: 'Konfirmasi Payment Voucher', exact: true });
  await expect(dialog.getByLabel('Nama bank penerima', { exact: true })).toHaveValue('');
  await dialog.getByLabel('Rekening vendor', { exact: true }).click();
  await page.getByRole('option', { name: /MANDIRI/ }).click();
  await expect(dialog.getByLabel('Nomor rekening penerima', { exact: true })).toHaveValue(
    '0098765432',
  );
  await dialog.getByRole('button', { name: 'Simpan draft', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(f.commands[0].body.paidTo).toEqual(accounts[1]);
  expect(
    (f.commands[0].body.invoices as { paymentAccounts: unknown[] }[])[0].paymentAccounts,
  ).toEqual(accounts);
  await expect(page).toHaveURL(/id=pv-real/);
  await page.reload();
  await expect(page.getByRole('article')).toContainText('MANDIRI');
  await expect(page.getByRole('article')).toContainText('0098765432');
});

test('incomplete draft saves without employee-code prompt or submit validation', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  f.actor.employeeCode = null;
  await page.route('**/api/payment-vouchers/read-invoice', (route) =>
    route.fulfill({ status: 422, json: { error: 'Dokumen belum terbaca' } }),
  );
  await page.goto('/easyrecap/payment-voucher/pengajuan');
  await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
  await page.getByLabel('Pilih invoice vendor').setInputFiles({
    name: 'unread.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF synthetic'),
  });
  const dialog = page.getByRole('dialog', { name: 'Konfirmasi Payment Voucher', exact: true });
  await dialog.getByRole('button', { name: 'Simpan draft', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('dialog', { name: 'Lengkapi kode karyawan', exact: true }),
  ).toHaveCount(0);
  expect(f.commands).toHaveLength(1);
  expect(f.commands[0].body.submit).toBe(false);
  expect((f.commands[0].body.invoices as { sourceId?: string }[])[0].sourceId).toBeUndefined();
});

test('drawn signatures default to blue and offer accessible selectable ink colors', async ({
  page,
}) => {
  await paymentVoucherAPI(page);
  await page.goto('/easyrecap/payment-voucher/pengajuan');
  await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
  await page.getByLabel('Pilih invoice vendor').setInputFiles({
    name: 'invoice.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF synthetic'),
  });
  const dialog = page.getByRole('dialog', { name: 'Konfirmasi Payment Voucher', exact: true });
  await dialog.getByRole('tab', { name: 'Gambar', exact: true }).click();
  await expect(dialog.getByRole('radio', { name: 'Warna tinta Biru', exact: true })).toBeChecked();
  const canvas = dialog.getByLabel('Area gambar tanda tangan', { exact: true });
  await canvas.scrollIntoViewIfNeeded();
  let box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 140, box.y + 45, { steps: 5 });
  await page.mouse.up();
  await dialog.getByRole('radio', { name: 'Warna tinta Merah', exact: true }).click();
  await expect(dialog.getByRole('radio', { name: 'Warna tinta Merah', exact: true })).toBeChecked();
  box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 80);
  await page.mouse.down();
  await page.mouse.move(box.x + 140, box.y + 95, { steps: 5 });
  await page.mouse.up();
  const colors = await canvas.evaluate((element: HTMLCanvasElement) => {
    const pixels = element.getContext('2d')!.getImageData(0, 0, 640, 180).data;
    let blue = 0,
      red = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] > 200 && pixels[i + 2] > 180 && pixels[i] < 80) blue++;
      if (pixels[i + 3] > 200 && pixels[i] > 150 && pixels[i + 2] < 80) red++;
    }
    return { blue, red };
  });
  expect(colors.blue).toBeGreaterThan(20);
  expect(colors.red).toBeGreaterThan(20);
  await page.screenshot({ path: 'tmp/pv-signature-ink-colors.png' });
});

for (const mobile of [false, true])
  test(
    'PV history pagination, return reason and printed fields stay readable (' +
      (mobile ? 'mobile' : 'desktop') +
      ')',
    async ({ page }) => {
      const f = await paymentVoucherAPI(page);
      await page.setViewportSize({ width: mobile ? 390 : 1600, height: mobile ? 844 : 1000 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/easyrecap/payment-voucher/pengajuan');
      await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
      await page.getByLabel('Pilih invoice vendor').setInputFiles({
        name: 'invoice.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF synthetic'),
      });
      const dialog = page.getByRole('dialog', { name: 'Konfirmasi Payment Voucher', exact: true });
      const received = dialog.getByLabel('Received by', { exact: true });
      await received.fill('Penerima Vendor');
      expect(
        await received.evaluate(
          (element) => element.parentElement!.parentElement!.getBoundingClientRect().height,
        ),
      ).toBeGreaterThanOrEqual(128);
      const emptyDate = dialog.getByLabel('Paid Date belum diisi', { exact: true });
      await expect(emptyDate.locator('[data-date-part]')).toHaveCount(3);
      for (const [part, count] of [
        ['day', 2],
        ['month', 3],
        ['year', 4],
      ] as const)
        await expect(emptyDate.locator('[data-date-part="' + part + '"] > span')).toHaveCount(
          count,
        );
      await dialog.getByRole('button', { name: 'Simpan draft', exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(page).toHaveURL(/id=pv-real/);
      const voucher = f.state.vouchers[0];
      voucher.status = 'returned';
      voucher.approvals[1] = {
        ...voucher.approvals[1],
        status: 'returned',
        at: '2026-12-08T07:58:00Z',
        reason: 'Masih ada poin yang keliru. Nominal Rp 8750000 perlu diperiksa.',
      };
      voucher.history = Array.from({ length: 12 }, (_, index) => ({
        id: 'activity-' + index,
        actor: 'Routing User',
        role: 'head' as const,
        version: 2,
        at: '2026-12-08T07:58:00Z',
        action:
          index === 11 ? 'Pengajuan dikembalikan ke Admin pengaju' : 'Aktivitas ' + (index + 1),
        note:
          index === 11
            ? 'Masih ada poin yang keliru. Nominal Rp 8750000 perlu diperiksa.'
            : index === 10
              ? '1 invoice. Total PV 42410435; total invoice sumber 8750000. Revisi pengajuan. Approval versi baru dimulai kembali.'
              : index === 9
                ? 'Invoice 26013624, Versi 2, kode KTA, tanggal 08 DEC 2026. Sudah diformat Rp 8.750.000.'
                : index === 8
                  ? 'Rincian PV diperbarui. Total PV IDR 2.170.000 menjadi IDR 1.980.000.'
                  : '',
      }));
      await page.reload();
      const history = page.getByRole('region', { name: 'Riwayat aktivitas', exact: true });
      await expect(history.getByRole('listitem')).toHaveCount(5);
      const reason = history.getByRole('note', { name: 'Alasan pengembalian', exact: true });
      await expect(reason).toContainText('Masih ada poin yang keliru.');
      await expect(reason).toContainText(/Rp\s*8\.750\.000/);
      await expect(history).toContainText(
        /Total PV Rp\s*42\.410\.435; total invoice sumber Rp\s*8\.750\.000/,
      );
      await expect(history).toContainText(
        'Invoice 26013624, Versi 2, kode KTA, tanggal 08 DEC 2026. Sudah diformat Rp 8.750.000.',
      );
      await expect(history).toContainText('Total PV Rp 2.170.000 menjadi Rp 1.980.000.');
      const pagination = history.getByRole('navigation', {
        name: 'Riwayat aktivitas',
        exact: true,
      });
      await expect(pagination.getByRole('button', { name: /sebelumnya/ })).toBeDisabled();
      await history.scrollIntoViewIfNeeded();
      await history.screenshot({
        path: 'tmp/pv-history-feedback-' + (mobile ? 'mobile' : 'desktop') + '.png',
      });
      await pagination.getByRole('button', { name: /berikutnya/ }).click();
      await expect(history.getByRole('listitem')).toHaveCount(5);
      await expect(history).toContainText('Aktivitas 7');
      await expect(history).not.toContainText('Masih ada poin');
      await pagination.getByRole('button', { name: /berikutnya/ }).click();
      await expect(history.getByRole('listitem')).toHaveCount(2);
      await expect(history).toContainText('Aktivitas 1');
      await expect(pagination.getByRole('button', { name: /berikutnya/ })).toBeDisabled();
      await pagination.getByRole('button', { name: /sebelumnya/ }).click();
      await expect(history).toContainText('Aktivitas 7');
      voucher.payment = { status: 'done', paidAt: '2026-09-08T07:58:00Z' };
      await page.reload();
      const paper = page.getByRole('article', { name: 'Dokumen PV/OP/2026/0001', exact: true });
      const date = paper.getByLabel('Paid Date 08 Sept 2026', { exact: true });
      await expect(date).toContainText('08SEP2026');
      await expect(date.locator('[data-date-part="month"] > span')).toHaveCount(3);
      const geometry = await date.evaluate((element) => {
        const boxes = [...element.querySelectorAll('[data-date-part]')].map((group) =>
          group.getBoundingClientRect(),
        );
        const row = element.parentElement!.getBoundingClientRect();
        return {
          gap1: boxes[1].left - boxes[0].right,
          gap2: boxes[2].left - boxes[1].right,
          right: Math.abs(element.getBoundingClientRect().right - row.right),
        };
      });
      expect(geometry.gap1).toBeGreaterThanOrEqual(7);
      expect(geometry.gap2).toBeGreaterThanOrEqual(7);
      expect(geometry.right).toBeLessThan(2);
      const receivedBox = paper.getByText('Received by *:', { exact: true }).locator('..');
      expect((await receivedBox.boundingBox())!.height).toBeGreaterThanOrEqual(128);
      await paper.scrollIntoViewIfNeeded();
      await paper.screenshot({
        path: 'tmp/pv-document-feedback-' + (mobile ? 'mobile' : 'desktop') + '.png',
      });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      expect(f.errors).toEqual([]);
    },
  );

for (const reducedMotion of ['reduce', 'no-preference'] as const)
  test('manual entry and attachment navigation with motion ' + reducedMotion, async ({ page }) => {
    await paymentVoucherAPI(page);
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize(
      reducedMotion === 'reduce' ? { width: 390, height: 844 } : { width: 1600, height: 900 },
    );
    await page.goto('/easyrecap/payment-voucher/pengajuan');
    await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
    const dialog = page.getByRole('dialog');
    const ocr = dialog.getByRole('button', { name: /Upload invoice vendor/ });
    await expect(ocr).toContainText('Total 25 MB');
    await expect(dialog.locator('#pv-source-limits')).toBeInViewport();
    await dialog.getByRole('button', { name: 'Isi manual', exact: true }).click();
    await expect(dialog.locator('#pv-purchase-form')).toBeFocused();
    await dialog.getByRole('button', { name: 'Tambah Lampiran' }).click();
    const target = dialog.getByRole('button', { name: 'Unggah lampiran tambahan' });
    await expect(target).toBeFocused();
    await expect(target).toBeInViewport();
    const close = dialog.getByRole('button', { name: 'Tutup', exact: true });
    await expect(
      dialog.getByRole('heading', { name: 'Konfirmasi Payment Voucher' }),
    ).toBeInViewport({ ratio: 1 });
    await expect(close).toBeInViewport({ ratio: 1 });
    await close.click();
    await expect(dialog).toBeHidden();
  });
