import { test, expect, type Page } from '@playwright/test';
import { paymentVoucherAPI } from '../helpers/payment-voucher-api';

async function visitGuide(page: Page) {
  const guide = page.locator('dialog[open]');
  const steps: string[] = [];
  await expect(guide).toBeVisible();
  for (let i = 0; i < 40; i++) {
    await expect(guide.locator('[data-pv-spotlight]')).toBeVisible();
    steps.push(await guide.innerText());
    const finish = guide.getByRole('button', { name: 'Selesai' });
    if (await finish.count()) {
      await finish.click();
      await expect(guide).toHaveCount(0);
      return steps.join(' ');
    }
    await guide.getByRole('button', { name: 'Lanjut' }).click();
  }
  throw new Error('Panduan tidak berakhir');
}

test('PV page guides show only available controls', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await paymentVoucherAPI(page);
  for (const name of ['approval', 'pengajuan', 'pv-list', 'proses-pembayaran']) {
    await page.goto('/easyrecap/payment-voucher/' + name);
    await page.getByRole('button', { name: 'Panduan halaman' }).click();
    expect(await visitGuide(page)).toContain('Cari dokumen');
  }
});

test('mobile PV guide handles navigation, examples and Escape without changing the form', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const fixture = await paymentVoucherAPI(page);
  await page.goto('/easyrecap/payment-voucher/pengajuan');
  await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
  const modal = page.locator('[role=dialog]');
  const help = modal.getByRole('button', { name: 'Panduan halaman' });
  await help.click();
  const guide = page.locator('dialog[open]');
  await expect(guide).toContainText('Pilih perusahaan');
  await guide.getByText('Lanjut', { exact: true }).click();
  await expect(guide).toContainText('Tentukan departemen');
  await guide.getByText('Kembali', { exact: true }).click();
  await expect(guide).toContainText('Pilih perusahaan');
  await page.keyboard.press('Escape');
  await expect(guide).toHaveCount(0);
  await expect(modal).toBeVisible();
  await help.click();
  expect(await visitGuide(page)).toContain('OCR');
  await modal.getByRole('button', { name: 'Isi manual', exact: true }).click();
  await modal.locator('#pv-purchase-form').fill('KW/123');
  await help.click();
  await expect(guide).toContainText('KW/2026/001');
  await guide.getByText('Lewati').click();
  await help.click();
  const content = await visitGuide(page);
  for (const text of [
    'Referensi sumber',
    'PT ABC',
    'Tanggal dokumen',
    'Tujuan pembayaran',
    '150000',
    'Paid To',
    'Dokumen pendukung',
    'Pilih tanda tangan',
    'Ajukan dokumen',
  ])
    expect(content).toContain(text);
  await expect(modal.locator('#pv-purchase-form')).toHaveValue('KW/123');
  expect(fixture.commands).toHaveLength(0);
});
test('smooth dimmed spotlight aligns with the selected control after scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('intgrte-theme', 'dark'));
  await paymentVoucherAPI(page);
  await page.goto('/easyrecap/payment-voucher/pengajuan');
  await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
  await page.getByRole('button', { name: 'Isi manual', exact: true }).click();
  await page.locator('#pv-purchase-form').fill('DOC-1');
  await page.locator('[role=dialog]').getByRole('button', { name: 'Panduan halaman' }).click();
  const guide = page.locator('dialog[open]');
  for (let i = 0; i < 32; i++) {
    if (
      (await guide.innerText()).includes('Paid To') &&
      (await guide.getByText('Paid To', { exact: true }).count())
    )
      break;
    await guide.getByRole('button', { name: 'Lanjut' }).click();
  }
  await expect
    .poll(() =>
      page.evaluate(() => {
        const rect = document.querySelector('#pv-paidto-name')!.getBoundingClientRect();
        const ring = document.querySelector('[data-pv-spotlight]')!;
        const box = ring.getBoundingClientRect();
        return (
          getComputedStyle(ring).visibility === 'visible' &&
          getComputedStyle(ring).boxShadow !== 'none' &&
          Math.abs(rect.top - box.top - 4) < 2 &&
          rect.top > 90 &&
          rect.bottom < innerHeight - 90
        );
      }),
    )
    .toBe(true);
  await page.screenshot({ path: 'tmp/pv-guide-mobile.png' });
  await guide.getByText('Lewati').click();
  await expect(page.locator('#pv-purchase-form')).toHaveValue('DOC-1');
});
