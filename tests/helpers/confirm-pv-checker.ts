import { expect, type Page } from '@playwright/test';

/** Complete purchase review through the UI before exercising older approval scenarios. */
export async function confirmPVChecker(page: Page) {
  await expect(
    page.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }),
  ).toBeVisible();
  const confirmation = page.getByRole('checkbox', {
    name: 'Saya telah memeriksa dan memastikan rincian PV serta Faktur Pembelian sudah sesuai.',
    exact: true,
  });
  if (!(await confirmation.count())) return;
  if (await confirmation.isDisabled()) {
    await page.getByRole('tab', { name: 'Faktur Pembelian', exact: true }).click();
    const form = page.getByLabel('No. Form', { exact: true });
    if (!(await form.inputValue())) await form.fill('FORM-UI-' + Date.now());
    await page.getByRole('button', { name: 'Pilih pemasok Accurate', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Pilih Pemasok Accurate', exact: true })
      .getByRole('button', { name: 'Pilih PT Vendor Accurate', exact: true })
      .click();
    const items = page
      .getByRole('table', { name: 'Barang Faktur Pembelian', exact: true })
      .getByRole('button', { name: /^Pilih barang untuk/ });
    for (let index = 0; index < (await items.count()); index++) {
      await items.nth(index).click();
      await page
        .getByRole('dialog', { name: 'Pilih Barang & Jasa Accurate', exact: true })
        .getByRole('button', { name: 'Pilih Barang Accurate', exact: true })
        .click();
    }
    await page.getByRole('tab', { name: /Biaya Lainnya/ }).click();
    const expenses = page
      .getByRole('table', { name: 'Biaya Faktur Pembelian', exact: true })
      .getByRole('button', { name: /^Pilih akun untuk/ });
    for (let index = 0; index < (await expenses.count()); index++) {
      const button = expenses.nth(index);
      const choice = /pph/i.test((await button.getAttribute('aria-label')) ?? '')
        ? 'PPh 23'
        : 'Input VAT NIS';
      await button.click();
      await page
        .getByRole('dialog', { name: 'Pilih Akun perkiraan Accurate', exact: true })
        .getByRole('button', { name: 'Pilih ' + choice, exact: true })
        .click();
    }
    await page.getByRole('button', { name: 'Simpan pemeriksaan', exact: true }).click();
    await expect(confirmation).toBeEnabled();
    await page.getByRole('tab', { name: 'Payment Voucher', exact: true }).click();
  }
  await confirmation.check();
}
