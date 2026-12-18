import { expect, test } from '@playwright/test';
import { paymentVoucherAPI } from '../helpers/payment-voucher-api';

const token = '11111111-1111-4111-8111-111111111111';
const path = `/payment-voucher/verify/${token}`;
const proof = {
  valid: true,
  name: 'PIC Finance',
  employeeCode: 'FIN-007',
  role: 'checker',
  documentKind: 'voucher',
  documentNumber: 'PV/OP/2026/0007',
  version: 1,
  approvedAt: '2026-12-08T03:30:00Z',
  timeZone: 'Asia/Jakarta',
  vouchers: [
    {
      referenceNumber: '0007',
      documentNumber: 'PV/OP/2026/0007',
      submittedAt: '2026-12-07T02:00:00Z',
    },
  ],
};

test('public verification shows PIC, employee code, PV reference and submission date without a session', async ({
  page,
}) => {
  const errors: string[] = [];
  const requests: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (request.url().includes('/api/')) requests.push(request.url());
  });
  await page.route('**/api/payment-voucher-verifications/**', (route) =>
    route.fulfill({ json: proof }),
  );
  await page.goto(`${path}?pv=pv-007`);
  await expect(page.locator('[data-verification-state="valid"]')).toBeVisible();
  await expect(page.getByText('PIC Finance', { exact: true })).toBeVisible();
  await expect(page.getByText('FIN-007', { exact: true })).toBeVisible();
  await expect(page.getByText('0007', { exact: true })).toBeVisible();
  await expect(page.getByText(/Tanggal pengajuan PV:/)).toContainText('7 Des 2026');
  expect(new Set(requests).size).toBe(1);
  expect(requests[0]).toContain(`/${token}?pv=pv-007`);
  await page.screenshot({ path: 'tmp/pv-verification-valid-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText('FIN-007', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'tmp/pv-verification-valid-mobile.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('unknown, malformed and superseded QR links show an invalid state without disclosing identity', async ({
  page,
}) => {
  await page.route('**/api/payment-voucher-verifications/**', (route) =>
    route.fulfill({ json: { valid: false, reason: 'not_found' } }),
  );
  await page.goto(path);
  await expect(page.getByRole('heading', { name: 'QR tidak valid', exact: true })).toBeVisible();
  await expect(
    page.locator('[data-verification-state="invalid"] .text-destructive').first(),
  ).toBeVisible();
  await expect(page.getByText('Nama PIC', { exact: true })).toHaveCount(0);
  await page.screenshot({ path: 'tmp/pv-verification-invalid.png', fullPage: true });
  await page.goto('/payment-voucher/verify/tautan-rusak');
  await expect(page.locator('[data-verification-state="invalid"]')).toBeVisible();
  await page.route('**/api/payment-voucher-verifications/**', (route) =>
    route.fulfill({ json: { valid: false, reason: 'no_longer_valid' } }),
  );
  await page.goto(path);
  await expect(page.getByText(/Dokumen telah dikembalikan atau direvisi/)).toBeVisible();
  await expect(page.getByText('PIC Finance', { exact: true })).toHaveCount(0);
});

test('service failure offers retry instead of declaring the signature invalid', async ({
  page,
}) => {
  let failing = true;
  await page.route('**/api/payment-voucher-verifications/**', (route) =>
    route.fulfill(
      failing ? { status: 503, json: { error: 'Temporarily unavailable' } } : { json: proof },
    ),
  );
  await page.goto(path);
  await expect(page.getByRole('heading', { name: 'Verifikasi belum tersedia' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'QR tidak valid', exact: true })).toHaveCount(0);
  failing = false;
  await page.getByRole('button', { name: 'Coba lagi' }).click();
  await expect(page.getByRole('heading', { name: 'Persetujuan valid' })).toBeVisible();
});

test('printed QR and drawn signatures use employee code and date; uploaded signatures have no caption', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  await page.goto('/easyrecap/payment-voucher/pengajuan');
  await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
  await page.getByLabel('Pilih invoice vendor').setInputFiles({
    name: 'invoice.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF synthetic'),
  });
  const dialog = page.getByRole('dialog', { name: 'Konfirmasi Payment Voucher', exact: true });
  await dialog.getByLabel('Saya telah memeriksa invoice dan rincian pengajuan.').check();
  await dialog.getByRole('button', { name: 'Tanda tangani & ajukan', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/id=pv-real/);
  const approval = f.state.vouchers[0].approvals[0];
  approval.at = '2026-12-08T03:30:00Z';
  approval.employeeCode = 'RU';
  const signatures = page.getByRole('table', { name: 'Lima tanda tangan PV', exact: true });
  const expectCentered = async () => {
    const image = signatures.getByRole('img').first();
    await expect(image).toBeVisible();
    const offset = await image.evaluate((element) => {
      const group = element.parentElement!;
      const cell = group.closest('td')!;
      const bounds = cell.getBoundingClientRect(),
        imageBounds = element.getBoundingClientRect();
      const caption = group.querySelector('small')?.getBoundingClientRect();
      return Math.abs(
        (imageBounds.y + (caption ? caption.bottom : imageBounds.bottom)) / 2 -
          (bounds.y + bounds.height / 2),
      );
    });
    expect(offset).toBeLessThan(4);
  };

  await page.reload();
  await expect(signatures).toContainText('RU - 08 DEC 2026');
  await expectCentered();
  await expect(signatures).not.toContainText('Routing User');
  await expect(signatures).not.toContainText('Disetujui');
  const image =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6p8AAAAASUVORK5CYII=';
  approval.signature = { method: 'draw', image };
  await page.reload();
  await expect(signatures.getByRole('img', { name: 'Tanda tangan Routing User' })).toBeVisible();
  await expect(signatures).toContainText('RU - 08 DEC 2026');
  await expectCentered();
  approval.signature = { method: 'upload', image };
  await page.reload();
  await expect(signatures.getByRole('img', { name: 'Tanda tangan Routing User' })).toBeVisible();
  await expectCentered();
  await signatures.screenshot({ path: 'tmp/pv-signature-centered.png' });
  await expect(signatures).not.toContainText('RU -');
  await expect(signatures).not.toContainText('Routing User');
  expect(f.errors).toEqual([]);
});
