import jsQR from 'jsqr';
import { expect, test, type Locator } from '@playwright/test';
import { confirmPVChecker } from '../helpers/confirm-pv-checker';
import { paymentVoucherAPI } from '../helpers/payment-voucher-api';
import type { PVList, Voucher } from '../../src/features/payment-voucher/types';
import type { Currency } from '../../src/features/payment-voucher/lib/currency';

async function checkSignatureQR(image: Locator, url: string, branded = true) {
  await expect(image).toBeVisible();
  const screenshot = await image.screenshot({ animations: 'disabled' });
  const { pixels, width, height } = await image.evaluate(async (_, data) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + data;
    await img.decode();
    const canvas = document.createElement('canvas');
    const width = (canvas.width = img.width);
    const height = (canvas.height = img.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0);
    const pixels = Array.from(ctx.getImageData(0, 0, width, height).data);
    return { pixels, width, height };
  }, screenshot.toString('base64'));
  expect(jsQR(new Uint8ClampedArray(pixels), width, height)?.data).toBe(url);
  const logoPixels = pixels.filter(
    (red, i) => i % 4 === 0 && red > 220 && pixels[i + 1] > 175 && pixels[i + 2] < 140,
  );
  if (!branded) {
    expect(logoPixels).toHaveLength(0);
    return;
  }
  expect(logoPixels.length).toBeGreaterThan(width * height * 0.004);
  // Transparent areas around the yellow strokes should stay white.
  const center = pixels.filter((_, i) => {
    const pixel = i / 4;
    return (
      i % 4 === 0 &&
      Math.abs((pixel % width) - width / 2) < width * 0.06 &&
      Math.abs(Math.floor(pixel / width) - height / 2) < height * 0.06
    );
  });
  expect(Math.min(...center)).toBeGreaterThan(200);
}

test('signature QR scans to the original verification URL in PV, PV List and proof', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  const id = '12345678-1234-4234-8234-123456789012';
  const url = 'https://example.org/payment-voucher/verify/11111111-1111-4111-8111-111111111111';
  const pv = voucher('0001', 'IDR', 40098123);
  pv.id = id;
  const proof = { signature: { method: 'qr' as const }, verificationUrl: url };
  pv.approvals[0] = { ...pv.approvals[0], ...proof };
  f.state.vouchers = [pv];
  const batch = list([pv]);
  batch.approvals = batch.approvals.map((item) =>
    item.role === 'services' ? { ...item, ...proof, status: 'approved' } : item,
  );
  f.state.lists = [batch];
  await page.goto('/easyrecap/payment-voucher/pv-list?id=pvl-real');
  await checkSignatureQR(page.locator('img[data-qr]'), url);
  await page.getByRole('button', { name: 'Lihat PV', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: pv.number, exact: true });
  await expect(dialog.locator('img[data-qr]')).toHaveCount(2);
  await checkSignatureQR(dialog.locator('img[data-qr]').first(), url + '?pv=' + id);
  await checkSignatureQR(dialog.locator('img[data-qr]').last(), url);
  await dialog.getByRole('button', { name: 'Tutup', exact: true }).click();
  await page.getByRole('button', { name: 'Lihat tanda tangan' }).last().click();
  await checkSignatureQR(page.getByAltText('QR verifikasi persetujuan'), url);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await checkSignatureQR(page.locator('img[data-qr]'), url);

  await page.route('**/branding/intgrte-logogram.png', (route) => route.abort());
  await page.reload();
  await checkSignatureQR(page.locator('img[data-qr]'), url, false);
});

for (const mobile of [false, true])
  for (const reduced of [false, true]) {
    test(`Lihat PV uses the standard modal and scrollbars (${mobile ? 'mobile' : 'desktop'}, ${reduced ? 'reduced' : 'full motion'})`, async ({
      page,
    }) => {
      const f = await paymentVoucherAPI(page);
      await page.setViewportSize({ width: mobile ? 390 : 1600, height: 1000 });
      await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
      f.state.vouchers = [voucher('0001', 'IDR', 40098123)];
      f.state.vouchers[0].approvals = (['requester', 'checker', 'head', 'director'] as const).map(
        (role) => ({
          role,
          personId: 'routing-user',
          name: 'Routing User',
          status: 'approved',
          at: '2026-12-09T03:00:00Z',
          employeeCode: 'RU',
          signature: { method: 'qr' },
          verificationUrl:
            'http://localhost:3000/payment-voucher/verify/11111111-1111-4111-8111-111111111111',
        }),
      );
      f.state.lists = [list(f.state.vouchers)];
      f.state.lists[0].approvals = f.state.lists[0].approvals.map((approval) =>
        approval.role === 'services'
          ? {
              ...approval,
              status: 'approved',
              at: '2026-12-09T03:00:00Z',
              employeeCode: 'RU',
              signature: { method: 'qr' },
              verificationUrl:
                'http://localhost:3000/payment-voucher/verify/11111111-1111-4111-8111-111111111111',
            }
          : approval,
      );
      await page.goto('/easyrecap/payment-voucher/pv-list?id=pvl-real');
      const trigger = page
        .getByRole('table', { name: 'PV List BCA', exact: true })
        .getByRole('button', { name: 'Lihat PV', exact: true });
      await trigger.click();
      const dialog = page.getByRole('dialog', { name: 'PV/OP/2026/0001', exact: true });
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveCSS('opacity', '1');
      await expect(dialog.locator('canvas')).toHaveCount(0);
      await expect(
        dialog.getByRole('article', { name: 'Dokumen PV/OP/2026/0001', exact: true }),
      ).toBeVisible();
      await expect(
        dialog.getByRole('img', { name: 'QR persetujuan Routing User', exact: true }),
      ).toHaveCount(5);
      const preview = dialog.getByRole('region', {
        name: 'Pratinjau format Payment Voucher',
        exact: true,
      });
      for (const scroll of [dialog.locator('.intgrte-scrollbar').first(), preview]) {
        expect(
          await scroll.evaluate((node) => ({
            width: getComputedStyle(node, '::-webkit-scrollbar').width,
            height: getComputedStyle(node, '::-webkit-scrollbar').height,
            arrows: getComputedStyle(node, '::-webkit-scrollbar-button').display,
          })),
        ).toEqual({ width: '6px', height: '6px', arrows: 'none' });
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
      if (!reduced)
        await page.screenshot({
          path: 'tmp/pv-preview-standard-' + (mobile ? 'mobile' : 'desktop') + '.png',
        });
      await dialog.getByRole('button', { name: 'Tutup', exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
      await trigger.click();
      await expect(dialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
      expect(f.errors).toEqual([]);
    });
  }

function voucher(id: string, currency: Currency, total: number): Voucher {
  return {
    id,
    currency,
    total,
    subtotal: total,
    tax: 0,
    number: `PV/OP/2026/${id}`,
    companyId: 'pt-real',
    department: 'Operasional',
    vendor: 'Vendor Operasional',
    invoiceNumber: `INV-${id}`,
    date: '2026-12-01',
    dueDate: '2026-12-20',
    description: 'Pembayaran jasa operasional dan pengadaan perlengkapan kantor.',
    requesterId: 'routing-user',
    requester: 'Routing User',
    status: 'ready',
    purchaseSync: { status: 'synced' },
    version: 1,
    createdAt: '2026-12-01T03:00:00Z',
    fileName: 'invoice.pdf',
    sourceKind: 'manual',
    history: [],
    paidTo: { name: 'PT Vendor Operasional', bank: 'BCA', accountNumber: '0012345678' },
    approvals: [
      {
        role: 'director',
        personId: 'routing-user',
        name: 'Routing User',
        status: 'approved',
        at: '2026-12-08T03:00:00Z',
      },
    ],
  };
}

function list(vouchers: Voucher[]): PVList {
  return {
    id: 'pvl-real',
    number: 'PVL/OP/2026/0001',
    companyId: 'pt-real',
    voucherIds: vouchers.map((voucher) => voucher.id),
    fundingBanks: Object.fromEntries(
      vouchers.map((voucher, index) => [voucher.id, index % 2 ? 'BNI' : 'BCA']),
    ),
    checkedById: 'routing-user',
    checkedBy: 'Routing User',
    status: 'approval',
    version: 1,
    createdAt: '2026-12-09T09:38:00Z',
    notes: '',
    history: [],
    approvals: [
      {
        role: 'finance',
        personId: 'routing-user',
        name: 'Routing User',
        status: 'approved',
        at: '2026-12-09T09:38:00Z',
      },
      { role: 'director', personId: 'routing-user', name: 'Routing User', status: 'pending' },
      { role: 'services', personId: 'routing-user', name: 'Routing User', status: 'pending' },
    ],
  };
}

for (const dark of [false, true])
  for (const mobile of [false, true]) {
    test(`PV List summary contains decisions and uses standard scrollbars (${dark ? 'dark' : 'light'}, ${mobile ? 'mobile' : 'desktop'})`, async ({
      page,
    }) => {
      const f = await paymentVoucherAPI(page);
      await page.setViewportSize({ width: mobile ? 390 : 1600, height: 1000 });
      await page.addInitScript(
        (theme) => localStorage.setItem('intgrte-theme', theme),
        dark ? 'dark' : 'light',
      );
      f.state.vouchers = [voucher('0001', 'IDR', 40098123)];
      if (dark !== mobile)
        f.state.vouchers.push(
          voucher('0002', 'USD', 424.1),
          voucher('0003', 'EUR', 12.34),
          voucher('0004', 'GBP', 9.5),
          voucher('0005', 'CNY', 1234.56),
        );
      f.state.lists = [list(f.state.vouchers)];
      await page.goto('/easyrecap/payment-voucher/approval?id=pvl-real');
      const summary = page.getByRole('region', { name: 'Rincian PV List', exact: true });
      await expect(summary).toContainText('PT Operasional');
      await expect(summary).toContainText('9 Des 2026');
      await expect(summary.getByText('Rp', { exact: true })).toBeVisible();
      await expect(summary).toContainText(/Rp\s*40\.098\.123/);
      await expect(summary).toContainText('Menunggu keputusan Anda');
      await expect(summary).not.toContainText('Tidak ada catatan tambahan');
      if (dark !== mobile) {
        for (const amount of ['424,10', '12,34', '9,50', '1.234,56'])
          await expect(summary).toContainText(amount);
      }
      for (const name of ['Kembalikan', 'Tanda tangani & setujui']) {
        await expect(summary.getByRole('button', { name, exact: true })).toBeVisible();
        await expect(page.getByRole('button', { name, exact: true })).toHaveCount(1);
      }
      const table = page.getByRole('table', { name: 'PV List BCA', exact: true });
      const scroller = table.locator('..');
      const scrollbar = await scroller.evaluate((node) => {
        const workspace = document.querySelector('.workspace-content');
        if (!workspace) throw Error('Workspace scrollbar missing');
        const read = (element: Element) => ({
          width: getComputedStyle(element, '::-webkit-scrollbar').width,
          height: getComputedStyle(element, '::-webkit-scrollbar').height,
          radius: getComputedStyle(element, '::-webkit-scrollbar-thumb').borderRadius,
          color: getComputedStyle(element, '::-webkit-scrollbar-thumb').backgroundColor,
          track: getComputedStyle(element, '::-webkit-scrollbar-track').backgroundColor,
          arrows: getComputedStyle(element, '::-webkit-scrollbar-button').display,
        });
        return { actual: read(node), standard: read(workspace) };
      });
      expect(scrollbar.actual).toEqual(scrollbar.standard);
      expect(scrollbar.actual.height).toBe('6px');
      const moved = await scroller.evaluate((node) => {
        node.scrollLeft = node.scrollWidth;
        return node.scrollLeft;
      });
      expect(moved).toBeGreaterThan(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await summary.screenshot({
        path: `tmp/pv-list-summary-${dark ? 'dark' : 'light'}-${mobile ? 'mobile' : 'desktop'}.png`,
      });
      await summary.getByRole('button', { name: 'Kembalikan', exact: true }).click();
      const returning = page.getByRole('dialog', { name: 'Kembalikan pengajuan', exact: true });
      await expect(returning.getByLabel('Alasan pengembalian', { exact: true })).toBeVisible();
      await returning.getByRole('button', { name: 'Batal', exact: true }).click();
      expect(f.commands).toHaveLength(0);
      await summary.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }).click();
      const approval = page.getByRole('dialog', { name: 'Tanda tangani PV List', exact: true });
      await approval.getByLabel('Saya telah memeriksa rincian dan menyetujui dokumen ini.').check();
      await approval.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }).click();
      await expect(approval).toBeHidden();
      expect(f.commands.at(-1)).toMatchObject({
        path: '/lists/pvl-real/decision',
        body: { role: 'director', returned: false, version: 1 },
      });
      // Another pending role remains available to this account; removing eligibility hides both actions.
      f.state.directory = [];
      await page.reload();
      await expect(page.getByRole('button', { name: 'Kembalikan', exact: true })).toHaveCount(0);
      await expect(
        page.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }),
      ).toHaveCount(0);
      expect(f.errors).toEqual([]);
    });
  }

test('later PV stages show locked job titles and larger table headings and totals', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  const pv = voucher('0001', 'IDR', 40098123);
  pv.approvals = (['requester', 'checker', 'head', 'director'] as const).map((role) => ({
    role,
    personId: 'routing-user',
    name: 'Routing User',
    status: 'approved',
    signature: { method: 'qr' },
  }));
  pv.approvalJobTitles = { head: 'Operations Manager', services: 'Finance Lead' };
  f.state.vouchers = [pv];
  f.state.lists = [list([pv])];
  await page.goto('/easyrecap/payment-voucher/pv-list?id=pvl-real');
  await page
    .getByRole('table', { name: 'PV List BCA', exact: true })
    .getByRole('button', { name: 'Lihat PV', exact: true })
    .click();
  const dialog = page.getByRole('dialog', { name: 'PV/OP/2026/0001', exact: true });
  const signatures = dialog.getByRole('table', { name: 'Lima tanda tangan PV', exact: true });
  const captions = signatures.getByRole('row').last();
  for (const title of ['Admin / Staff', 'Operations Manager', 'Finance Lead', 'Director'])
    await expect(captions).toContainText(title);
  await expect(captions.getByRole('button')).toHaveCount(0);
  await expect(captions.getByRole('cell').nth(1)).toBeEmpty();
  const paper = dialog.getByRole('article', { name: 'Dokumen PV/OP/2026/0001', exact: true });
  await expect(paper.getByRole('heading', { name: 'Payment Voucher', exact: true })).toHaveCSS(
    'font-size',
    '24px',
  );
  for (const name of ['Reference **', 'Debit **', 'Credit **', 'Description', 'Amount']) {
    const heading = paper.getByRole('columnheader', { name, exact: true });
    await expect(heading).toHaveCSS('font-size', '13px');
    await expect(heading).toHaveCSS('text-transform', 'uppercase');
    await expect(heading).toHaveCSS('font-weight', '700');
  }
  for (const name of ['Total **', 'Total'])
    await expect(paper.getByText(name, { exact: true })).toHaveCSS('font-size', '16px');
  await paper
    .getByRole('table', { name: 'Deskripsi dan amount PV', exact: true })
    .screenshot({ path: 'tmp/pv-table-heading-reference.png' });
  expect(f.errors).toEqual([]);
});

test('the active checker edits PV captions and all positions lock as soon as Checked by approves', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  const pv = voucher('0001', 'IDR', 40098123);
  pv.status = 'checker';
  delete pv.purchaseSync;
  pv.approvals = (['requester', 'checker', 'head', 'director'] as const).map((role) => ({
    role,
    personId: 'routing-user',
    name: 'Routing User',
    status: role === 'requester' ? 'approved' : 'pending',
  }));
  f.state.vouchers = [pv];
  await page.goto('/easyrecap/payment-voucher/approval?id=0001');
  const table = page.getByRole('table', { name: 'Lima tanda tangan PV', exact: true });
  await expect(table.getByRole('button')).toHaveCount(4);
  await table.getByRole('button', { name: 'Ubah jabatan Department Head', exact: true }).click();
  const edit = page.getByRole('dialog', { name: 'Ubah jabatan penandatangan', exact: true });
  await edit.getByLabel('Jabatan', { exact: true }).fill('Engineering Manager');
  await edit.getByRole('button', { name: 'Simpan jabatan', exact: true }).click();
  await expect(edit).toBeHidden();
  await expect(table).toContainText('Engineering Manager');
  await page.reload();
  await expect(table).toContainText('Engineering Manager');
  await confirmPVChecker(page);
  await page.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }).click();
  const approval = page.getByRole('dialog', { name: 'Tanda tangani pengajuan PV', exact: true });
  await approval.getByLabel('Saya telah memeriksa rincian dan menyetujui dokumen ini.').check();
  await approval.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }).click();
  await expect(approval).toBeHidden();
  await expect(table.getByRole('button')).toHaveCount(0);
  await page.reload();
  await expect(table.getByRole('button')).toHaveCount(0);
  await page.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }).click();
  await expect(approval).toContainText('Engineering Manager');
  await expect(approval.getByRole('button', { name: /Ubah jabatan/ })).toHaveCount(0);
  await approval.getByLabel('Saya telah memeriksa rincian dan menyetujui dokumen ini.').check();
  await approval.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }).click();
  await expect(approval).toBeHidden();
  await expect(table.getByRole('button')).toHaveCount(0);
  await expect(table).toContainText('Engineering Manager');
  expect(f.errors).toEqual([]);
});

test('requester sets all PV captions in the draft form without submitting the parent form', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  const pv = voucher('0001', 'IDR', 40098123);
  pv.status = 'draft';
  pv.approvals = (['requester', 'checker', 'head', 'director'] as const).map((role) => ({
    role,
    personId: 'routing-user',
    name: 'Routing User',
    status: 'pending',
  }));
  f.state.vouchers = [pv];
  await page.goto('/easyrecap/payment-voucher/pengajuan?id=0001');
  await page.getByRole('button', { name: 'Edit draft', exact: true }).click();
  const editor = page.getByRole('dialog').first();
  const table = editor.getByRole('table', { name: 'Lima tanda tangan PV', exact: true });
  await expect(table.getByRole('button')).toHaveCount(4);
  for (const [label, title] of [
    ['Made by', 'Administration Officer'],
    ['Services', 'Finance Lead'],
  ]) {
    await table.getByRole('button', { name: 'Ubah jabatan ' + label, exact: true }).click();
    const modal = page.getByRole('dialog', { name: 'Ubah jabatan penandatangan', exact: true });
    await modal.getByLabel('Jabatan', { exact: true }).fill(title);
    await modal.getByRole('button', { name: 'Simpan jabatan', exact: true }).click();
    await expect(modal).toBeHidden();
    await expect(table).toContainText(title);
    expect(f.commands).toHaveLength(0);
  }
  await editor.getByRole('button', { name: 'Simpan draft', exact: true }).click();
  await expect(editor).toBeHidden();
  expect(f.commands.at(-1)).toMatchObject({
    path: '/vouchers/0001',
    body: {
      approvalJobTitles: { requester: 'Administration Officer', services: 'Finance Lead' },
      submit: false,
    },
  });
  expect(f.errors).toEqual([]);
});
