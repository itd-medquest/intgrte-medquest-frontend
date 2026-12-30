import { expect, test } from '@playwright/test';
import { paymentVoucherAPI } from '../helpers/payment-voucher-api';

const securityItems = [
  {
    description:
      'Project jasa keamanan; Reimburse biaya tenaga kerja; Periode 21 September - 20 Oktober 2026',
    amount: 20691216,
  },
  { description: 'Management Fee 8%', amount: 1655297 },
  { description: 'PPN', amount: 182083 },
  { description: 'PPH 23', amount: -33106 },
];
const goodsItems = ['LABEL SERAQU ANTI-A', 'LABEL SERAQU ANTI-B', 'LABEL SERAQU ANTI-D'].map(
  (description) => ({ description, amount: 2925000 }),
);

for (const mobile of [false, true])
  test(`itemized multi-file PV keeps negative withholding and omits zero VAT through draft reload (${mobile ? 'mobile' : 'desktop'})`, async ({
    page,
  }) => {
    const f = await paymentVoucherAPI(page);
    await page.setViewportSize({ width: mobile ? 390 : 1600, height: mobile ? 844 : 1100 });
    let reads = 0;
    await page.route('**/api/payment-vouchers/read-invoice', (route) => {
      const first = reads++ === 0;
      return route.fulfill({
        json: {
          sourceId: `source-${reads}`,
          pageCount: 1,
          invoices: [
            {
              vendor: 'PT CONTOH VENDOR',
              invoiceNumber: 'INV-001',
              date: '2026-10-28',
              dueDate: '2026-11-17',
              description: first ? 'Jasa keamanan; Management Fee 8%' : 'Pembelian label',
              subtotal: first ? 22313407 : 8775000,
              tax: first ? 182083 : 0,
              items: first ? securityItems : goodsItems,
              paidTo: { name: 'PT CONTOH VENDOR', bank: 'BCA', accountNumber: '0012345678' },
              reading: { method: 'ocr', confidence: 90, warnings: [] },
            },
          ],
        },
      });
    });
    await page.goto('/easyrecap/payment-voucher/pengajuan');
    await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
    await page.getByLabel('Pilih invoice vendor').setInputFiles(
      ['security', 'labels'].map((name) => ({
        name: `${name}.pdf`,
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF synthetic'),
      })),
    );
    const dialog = page.getByRole('dialog', { name: 'Konfirmasi Payment Voucher', exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Mata uang PV', { exact: true })).toHaveText('Rp — Rupiah');
    await expect(dialog.locator('article').locator('..')).toHaveCSS('border-radius', '0px');
    const items = [...securityItems, ...goodsItems];
    await expect(dialog.getByLabel(/^Description Recorded baris/)).toHaveCount(7);
    for (const [index, item] of items.entries()) {
      await expect(
        dialog.getByLabel(`Description Recorded baris ${index + 1}`, { exact: true }),
      ).toHaveValue(item.description);
      await expect(
        dialog.getByLabel(`Amount Recorded baris ${index + 1}`, { exact: true }),
      ).toHaveValue(new Intl.NumberFormat('id-ID').format(item.amount));
    }
    await expect(dialog.getByLabel(/^Description Paid baris/)).toHaveCount(5);
    const pph = dialog.getByLabel('Amount Recorded baris 4', { exact: true });
    const toggle = dialog.getByRole('button', { name: 'Potongan Recorded baris 4', exact: true });
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await toggle.click();
    await expect(pph).toHaveValue('33.106');
    await expect(dialog.getByText(/Total PV Rp.*berbeda dari total invoice sumber/)).toHaveCount(0);
    await pph.fill('');
    await pph.pressSequentially('-33106');
    await expect(pph).toHaveValue('-33.106');
    expect(await pph.evaluate((input: HTMLInputElement) => input.selectionStart)).toBe(7);
    await pph.press('ControlOrMeta+A');
    await pph.evaluate((input: HTMLInputElement) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text', '-Rp 33.106');
      input.dispatchEvent(
        new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }),
      );
    });
    await expect(pph).toHaveValue('-33.106');
    await expect(dialog.getByText(/Total PV Rp.*berbeda dari total invoice sumber/)).toHaveCount(0);
    await expect(
      dialog.getByRole('group', { name: 'Aksi konfirmasi Payment Voucher' }),
    ).toContainText('31.270.490');
    await page.screenshot({
      path: `tmp/pv-itemized-${mobile ? 'mobile' : 'desktop'}.png`,
      fullPage: true,
    });
    await dialog.getByRole('button', { name: 'Simpan draft', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/id=pv-real/);
    expect(f.commands[0].body.descriptionRows).toMatchObject({
      recorded: expect.arrayContaining([
        expect.objectContaining({ description: 'PPH 23', amount: -33106 }),
      ]),
    });
    expect(f.commands[0].body.invoices).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ items: securityItems, currency: 'IDR' }),
        expect.objectContaining({ items: goodsItems, currency: 'IDR' }),
      ]),
    );
    await page.reload();
    const paper = page.getByRole('article', { name: 'Dokumen PV/OP/2026/0001', exact: true });
    await expect(paper).toContainText('31.270.490');
    await expect(paper.getByRole('table', { name: 'Deskripsi dan amount PV' })).toContainText(
      '-Rp',
    );
    await page.getByRole('button', { name: 'Edit draft', exact: true }).click();
    await expect(dialog.getByLabel('Amount Recorded baris 4', { exact: true })).toHaveValue(
      '-33.106',
    );
    await expect(dialog.getByLabel(/^Description Recorded baris/)).toHaveCount(7);
    expect(f.errors).toEqual([]);
  });

test('replacing a detailed source clears all of its old rows while preserving manual Paid rows', async ({
  page,
}) => {
  await paymentVoucherAPI(page);
  let reads = 0;
  await page.route('**/api/payment-vouchers/read-invoice', (route) => {
    reads++;
    return route.fulfill({
      json: {
        sourceId: `source-${reads}`,
        invoices: [
          {
            vendor: 'Vendor',
            invoiceNumber: `INV-${reads}`,
            date: '2026-10-28',
            dueDate: '2026-11-17',
            description: 'Jasa',
            subtotal: 22313407,
            tax: 182083,
            items: reads === 1 ? securityItems : [{ description: 'Pengganti', amount: 22495490 }],
            paidTo: { name: 'Vendor', bank: 'BCA', accountNumber: '0012345678' },
            reading: { method: 'text', warnings: [] },
          },
        ],
      },
    });
  });
  const file = {
    name: 'invoice.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF synthetic'),
  };
  await page.goto('/easyrecap/payment-voucher/pengajuan');
  await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
  await page.getByLabel('Pilih invoice vendor').setInputFiles(file);
  const dialog = page.getByRole('dialog', { name: 'Konfirmasi Payment Voucher', exact: true });
  await dialog.getByLabel('Description Paid baris 1', { exact: true }).fill('Catatan manual Paid');
  await dialog.getByText('Data invoice sumber (1)', { exact: true }).click();
  await dialog.getByLabel('Ganti file invoice 1', { exact: true }).setInputFiles(file);
  await expect(dialog.getByLabel('Description Recorded baris 1', { exact: true })).toHaveValue(
    'Pengganti',
  );
  await expect(dialog.getByLabel('Description Recorded baris 4', { exact: true })).toHaveValue('');
  await expect(dialog.getByLabel('Description Paid baris 1', { exact: true })).toHaveValue(
    'Catatan manual Paid',
  );
});
