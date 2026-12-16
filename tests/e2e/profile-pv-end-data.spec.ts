import { expect, test, type Locator } from '@playwright/test';
import { workspaceRoutingApi } from '../helpers/workspace-routing-api';
import { paymentVoucherAPI } from '../helpers/payment-voucher-api';

async function expectStampAcrossLine(paper: Locator) {
  await expect
    .poll(() =>
      paper.evaluate((element) => {
        const cells = [...element.querySelectorAll('[data-end-of-data-segment]')];
        const note = element.querySelector<HTMLElement>('[role="note"]');
        const title = note?.querySelector<HTMLElement>('strong');
        const identity = note?.querySelector<HTMLElement>('span');
        if (!cells.length || !note || !title || !identity) return false;
        const first = cells[0].getBoundingClientRect();
        const last = cells[cells.length - 1].getBoundingClientRect();
        const dx = first.width;
        const dy = first.top - last.bottom;
        const distance = (label: HTMLElement) => {
          const box = label.getBoundingClientRect();
          return (
            (dx * ((box.top + box.bottom) / 2 - last.bottom) -
              dy * ((box.left + box.right) / 2 - first.left)) /
            Math.hypot(dx, dy)
          );
        };
        const box = note.getBoundingClientRect();
        return (
          distance(title) < -title.offsetHeight / 2 - 1 &&
          distance(identity) > identity.offsetHeight / 2 + 1 &&
          box.top >= first.top - 1 &&
          box.bottom <= last.bottom + 1
        );
      }),
    )
    .toBe(true);
}

for (const mobile of [false, true])
  test(`account profile stores uppercase code/photo and retains password controls (${mobile ? 'mobile' : 'desktop'})`, async ({
    page,
  }) => {
    const fixture = await workspaceRoutingApi(page);
    fixture.actor.employeeCode = null;
    await page.setViewportSize({ width: mobile ? 390 : 1440, height: mobile ? 844 : 1000 });
    await page.goto('/easyrecap/account');
    await expect(page.getByLabel('Nama', { exact: true })).toHaveValue('Routing User');
    await expect(page.getByLabel('Nama', { exact: true })).toHaveJSProperty('readOnly', true);
    await page.getByLabel('Kode karyawan', { exact: true }).fill('rap-01');
    await expect(page.getByLabel('Kode karyawan', { exact: true })).toHaveValue('RAP-01');
    const png = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 40;
      canvas.height = 40;
      const c = canvas.getContext('2d')!;
      c.fillStyle = '#5343df';
      c.fillRect(0, 0, 40, 40);
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await page.getByLabel('Foto profil', { exact: true }).setInputFiles({
      name: 'profile.png',
      mimeType: 'image/png',
      buffer: Buffer.from(png, 'base64'),
    });
    await page.getByRole('button', { name: 'Simpan profil', exact: true }).click();
    await expect(page.getByText('Profil berhasil disimpan.', { exact: true })).toBeVisible();
    await expect(
      page
        .getByRole('button', { name: 'Menu profil Routing User', exact: true })
        .getByRole('img', { name: 'Foto profil Routing User', exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Kode karyawan', { exact: true })).toHaveValue('RAP-01');
    await expect(page.getByRole('heading', { name: 'Ubah password', exact: true })).toBeVisible();
    await page.screenshot({
      path: `tmp/profile-${mobile ? 'mobile' : 'desktop'}.png`,
      fullPage: true,
    });
    await page.getByRole('button', { name: 'Hapus foto', exact: true }).click();
    await page.getByRole('button', { name: 'Simpan profil', exact: true }).click();
    await expect.poll(() => fixture.actor.image).toBeNull();
    await expect(
      page
        .getByRole('button', { name: 'Menu profil Routing User', exact: true })
        .getByRole('img', { name: 'Foto profil Routing User', exact: true }),
    ).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    expect(fixture.errors).toEqual([]);
  });

test('missing employee code prompts on submission, cancel preserves input and saving once persists profile plus stamped PV', async ({
  page,
}) => {
  const fixture = await paymentVoucherAPI(page);
  fixture.actor.employeeCode = null;
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('/easyrecap/payment-voucher/pengajuan');
  await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
  await page.getByLabel('Pilih invoice vendor').setInputFiles({
    name: 'invoice.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF synthetic'),
  });
  const review = page.getByRole('dialog', { name: 'Konfirmasi Payment Voucher', exact: true });
  await review
    .getByLabel('Description Recorded baris 1', { exact: true })
    .fill('Pembayaran pelunasan sticker');
  await review
    .getByRole('checkbox', { name: 'Saya telah memeriksa invoice dan rincian pengajuan.' })
    .check();
  await review.getByRole('button', { name: 'Tanda tangani & ajukan', exact: true }).click();
  const modal = page.getByRole('dialog', { name: 'Lengkapi kode karyawan', exact: true });
  await expect(modal).toBeVisible();
  expect(fixture.commands).toHaveLength(0);
  await modal.getByRole('button', { name: 'Batal', exact: true }).click();
  await expect(review.getByLabel('Description Recorded baris 1', { exact: true })).toHaveValue(
    'Pembayaran pelunasan sticker',
  );
  await review
    .getByRole('checkbox', { name: 'Saya telah memeriksa invoice dan rincian pengajuan.' })
    .check();
  await review.getByRole('button', { name: 'Tanda tangani & ajukan', exact: true }).click();
  await modal.getByLabel('Kode karyawan', { exact: true }).fill('rAp');
  await expect(modal.getByLabel('Kode karyawan', { exact: true })).toHaveValue('RAP');
  await modal.getByRole('button', { name: 'Simpan kode & lanjutkan', exact: true }).click();
  await expect(review).toBeHidden();
  expect(fixture.commands).toHaveLength(1);
  await expect(page).toHaveURL(/id=pv-real/);
  await page.reload();
  const paper = page.getByRole('article', { name: 'Dokumen PV/OP/2026/0001', exact: true });
  await expect(paper.getByRole('note', { name: /End of Data · RAP/ })).toBeVisible();
  await expect(paper.locator('[data-end-of-data-segment]')).toHaveCount(9);
  await expectStampAcrossLine(paper);
  expect(fixture.state.vouchers[0].total).toBe(1000000);
  await paper
    .getByRole('table', { name: 'Deskripsi dan amount PV', exact: true })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'tmp/pv-end-data-desktop.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await paper
    .getByRole('table', { name: 'Deskripsi dan amount PV', exact: true })
    .scrollIntoViewIfNeeded();
  await paper.evaluate((element) => {
    if (element.parentElement) element.parentElement.scrollLeft = element.parentElement.scrollWidth;
  });
  await page.screenshot({ path: 'tmp/pv-end-data-mobile.png' });
  await expectStampAcrossLine(paper);
  const paid = fixture.state.vouchers[0].descriptionRows!.paid;
  paid[4].description = 'Catatan pada baris terakhir';
  await page.reload();
  await expect(paper.getByRole('note', { name: /End of Data/ })).toHaveCount(0);
  paid[4].description = '';
  paid[0].description = 'Catatan Paid';
  await page.reload();
  await expect(paper.locator('[data-end-of-data-segment]')).toHaveCount(4);
  await expectStampAcrossLine(paper);
  paid[3].description = 'Catatan sebelum baris kosong terakhir';
  await page.reload();
  await expect(paper.locator('[data-end-of-data-segment]')).toHaveCount(1);
  await expectStampAcrossLine(paper);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.emulateMedia({ media: 'print' });
  await expectStampAcrossLine(paper);
  await paper
    .getByRole('table', { name: 'Deskripsi dan amount PV', exact: true })
    .screenshot({ path: 'tmp/pv-end-data-single-row-print.png' });
  await page.emulateMedia({ media: 'screen' });
  await page.goto('/easyrecap/account');
  await expect(page.getByLabel('Kode karyawan', { exact: true })).toHaveValue('RAP');
  expect(fixture.errors).toEqual([]);
});
