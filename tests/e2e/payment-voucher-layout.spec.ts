import { expect, test } from '@playwright/test';
import { paymentVoucherAPI } from '../helpers/payment-voucher-api';
import { selectOption } from '../helpers/select-option';
import { matchesPVPeriod } from '../../src/features/payment-voucher/lib/list-filters';
import type { Voucher } from '../../src/features/payment-voucher/types';

function voucher(id: string, patch: Partial<Voucher> = {}): Voucher {
  return {
    id,
    number: `PV/OP/2026/${id}`,
    referenceNumber: id,
    companyId: 'pt-real',
    department: 'Operasional',
    vendor: `Vendor ${id}`,
    invoiceNumber: `INV-${id}`,
    date: '2026-12-08',
    dueDate: '2026-12-20',
    description: 'Jasa operasional',
    subtotal: 1000000,
    tax: 0,
    total: 1000000,
    fileName: 'invoice.pdf',
    sourceKind: 'manual',
    requesterId: 'routing-user',
    requester: 'Routing User',
    status: 'checker',
    version: 1,
    history: [],
    createdAt: '2026-12-08T17:00:00Z',
    approvals: [
      { role: 'requester', personId: 'routing-user', name: 'Routing User', status: 'approved' },
      { role: 'checker', personId: 'routing-user', name: 'Routing User', status: 'pending' },
      { role: 'head', personId: 'routing-user', name: 'Routing User', status: 'pending' },
      { role: 'director', personId: 'routing-user', name: 'Routing User', status: 'pending' },
    ],
    ...patch,
  };
}
const views = [
  ['pengajuan', 'Pengajuan PV', 'Periode pengajuan'],
  ['approval', 'Approval', 'Periode dokumen'],
  ['pv-list', 'PV List', 'Periode pembuatan PV List'],
  ['proses-pembayaran', 'Proses Pembayaran', 'Periode pembuatan PV List'],
] as const;

for (const mobile of [false, true])
  for (const [path, title, period] of views)
    test(`PV ${path} follows the standard header, summary, filters and refresh placement (${mobile ? 'mobile' : 'desktop'})`, async ({
      page,
    }) => {
      const f = await paymentVoucherAPI(page);
      await page.setViewportSize({ width: mobile ? 390 : 1600, height: mobile ? 844 : 1000 });
      await page.goto(`/easyrecap/payment-voucher/${path}`);
      await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Alur Payment Voucher' })).toHaveCount(0);
      if (!mobile) {
        await expect(
          page
            .getByRole('navigation', { name: 'Submenu Payment Voucher', exact: true })
            .getByRole('link')
            .first(),
        ).toHaveText('Approval');
      }
      await expect(page.getByLabel('Peran aktif', { exact: true })).toHaveCount(0);
      await expect(page.locator('main .page-heading > div > p')).not.toHaveText('Payment Voucher');
      const summary = page.getByLabel('Ringkasan Payment Voucher', { exact: true });
      await expect(summary.locator('[data-slot=card]')).toHaveCount(3);
      await expect(summary.locator('[data-slot=card][data-tone=brand]')).toHaveCount(1);
      const list = page.locator('#pv-document-list');
      await expect(list.getByRole('button', { name: 'Muat ulang', exact: true })).toBeVisible();
      await expect(
        list
          .getByRole('button', { name: 'Muat ulang', exact: true })
          .locator('xpath=ancestor::*[@data-slot="card-header"]'),
      ).toHaveCount(1);
      await expect(list.getByLabel('Cari dokumen')).toBeVisible();
      await expect(list.getByLabel('Perusahaan', { exact: true })).toBeVisible();
      await expect(list.getByLabel('Status dokumen', { exact: true })).toBeVisible();
      await list.getByLabel(period, { exact: true }).click();
      const calendar = page.getByRole('dialog', { name: period, exact: true });
      await expect(calendar).toBeVisible();
      await expect(
        calendar.getByRole('button', { name: 'Terapkan', exact: true }),
      ).toBeInViewport();
      await page.keyboard.press('Escape');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      if (!mobile) await page.screenshot({ path: `tmp/pv-standard-${path}.png`, fullPage: true });
      expect(f.errors).toEqual([]);
    });

test('PV date range uses inclusive WIB dates and invalid dates cannot pass an active period', () => {
  expect(matchesPVPeriod('2026-12-08T16:59:59Z', '2026-12-09', '2026-12-09')).toBe(false);
  expect(matchesPVPeriod('2026-12-08T17:00:00Z', '2026-12-09', '2026-12-09')).toBe(true);
  expect(matchesPVPeriod('2026-12-09T16:59:59Z', '2026-12-09', '2026-12-09')).toBe(true);
  expect(matchesPVPeriod('2026-12-09T17:00:00Z', '2026-12-09', '2026-12-09')).toBe(false);
  expect(matchesPVPeriod('invalid', '2026-12-09', '')).toBe(false);
});

for (const dark of [false, true])
  for (const mobile of [false, true])
    test(`shared pill tabs keep active and hover geometry, keyboard access and toolbar placement (${dark ? 'dark' : 'light'}, ${mobile ? 'mobile' : 'desktop'})`, async ({
      page,
    }) => {
      const f = await paymentVoucherAPI(page);
      await page.setViewportSize({ width: mobile ? 390 : 1600, height: 1000 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript(
        (theme) => localStorage.setItem('intgrte-theme', theme),
        dark ? 'dark' : 'light',
      );
      await page.goto('/easyrecap/payment-voucher/pv-list');
      const tabs = page.getByRole('tablist', { name: 'Daftar pembayaran', exact: true });
      const lists = tabs.getByRole('tab', { name: 'Daftar PV List', exact: true });
      const ready = tabs.getByRole('tab', { name: 'PV siap disusun', exact: true });
      const refresh = page.getByRole('button', { name: 'Muat ulang', exact: true });
      await expect(tabs.getByRole('tab').first()).toHaveAttribute('aria-label', 'Daftar PV List');
      await expect(lists).toHaveAttribute('aria-selected', 'true');
      await expect(
        tabs.locator('..').getByRole('button', { name: 'Muat ulang', exact: true }),
      ).toBeVisible();
      await expect(lists).toHaveCSS('background-color', 'rgb(83, 67, 223)');
      await expect(lists).toHaveCSS('color', 'rgb(255, 255, 255)');
      const geometry = async () =>
        ready.evaluate((element) => {
          const css = getComputedStyle(element);
          return [
            css.borderTopLeftRadius,
            css.borderTopRightRadius,
            css.borderBottomRightRadius,
            css.borderBottomLeftRadius,
          ].map(parseFloat);
        });
      const before = await geometry();
      const buttonBox = await ready.boundingBox();
      expect(buttonBox).not.toBeNull();
      expect(before[0]).toBe(0);
      expect(before[3]).toBe(0);
      expect(before[1]).toBeGreaterThanOrEqual(buttonBox!.height / 2);
      expect(before[2]).toBe(before[1]);
      await expect(lists).toHaveCSS('border-top-right-radius', '0px');
      await expect(lists).toHaveCSS('border-bottom-right-radius', '0px');
      await expect(lists).not.toHaveCSS('border-top-left-radius', '0px');
      await ready.hover();
      expect(await geometry()).toEqual(before);
      await expect(ready).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await lists.focus();
      await page.keyboard.press('ArrowRight');
      await expect(ready).toBeFocused();
      await expect(ready).toHaveAttribute('aria-selected', 'true');
      await expect(ready).toHaveCSS('background-color', 'rgb(83, 67, 223)');
      await expect(ready).toHaveCSS('outline-style', 'none');
      await expect(ready).not.toHaveCSS('box-shadow', 'none');
      await expect(ready).toHaveCSS('transition-duration', '0s');
      await page.keyboard.press('Home');
      await expect(lists).toHaveAttribute('aria-selected', 'true');
      await lists.hover();
      await expect(lists).toHaveCSS('background-color', 'rgb(83, 67, 223)');
      if (!mobile) {
        const tabBox = await tabs.boundingBox();
        const refreshBox = await refresh.boundingBox();
        expect(tabBox!.height).toBe(refreshBox!.height);
        expect(tabBox!.x + tabBox!.width).toBeLessThan(refreshBox!.x);
        expect(
          Math.abs(tabBox!.y + tabBox!.height / 2 - refreshBox!.y - refreshBox!.height / 2),
        ).toBeLessThan(2);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.getByRole('heading', { name: 'PV List', exact: true }).click();
      await page.locator('#pv-document-list [data-slot=card-header]').screenshot({
        path: `tmp/pv-pill-toolbar-${dark ? 'dark' : 'light'}-${mobile ? 'mobile' : 'desktop'}.png`,
      });
      expect(f.errors).toEqual([]);
    });

test('PV summaries and rows share search, company and date filters while status filters only rows', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  f.state.companies.push({ id: 'pt-two', name: 'PT Kedua', short: 'DUA' });
  f.state.directory.forEach((person) => person.companyIds.push('pt-two'));
  f.state.vouchers = [
    voucher('old', { createdAt: '2026-12-08T16:59:59Z' }),
    voucher('today', {
      vendor: 'Vendor Tengah',
      createdAt: '2026-12-08T17:00:00Z',
      total: 2000000,
    }),
    voucher('next', { createdAt: '2026-12-09T17:00:00Z', total: 4000000 }),
    voucher('other', { companyId: 'pt-two', total: 8000000, status: 'draft' }),
  ];
  await page.goto('/easyrecap/payment-voucher/pengajuan');
  await page.getByLabel('Periode pengajuan', { exact: true }).click();
  const calendar = page.getByRole('dialog', { name: 'Periode pengajuan', exact: true });
  await selectOption(calendar.getByRole('combobox').nth(0), '11');
  await selectOption(calendar.getByRole('combobox').nth(1), '2026');
  await calendar.locator('td:not([data-outside=true]) button').filter({ hasText: /^9$/ }).click();
  await calendar.getByRole('button', { name: 'Terapkan', exact: true }).click();
  const rows = page.locator('#pv-document-list tbody tr');
  await expect(rows).toHaveCount(2);
  const amount = page
    .getByLabel('Ringkasan Payment Voucher', { exact: true })
    .locator('[data-slot=card]')
    .filter({ hasText: 'Nilai pengajuan' })
    .locator('strong');
  await expect(amount).toContainText('10.000.000');
  await selectOption(page.getByLabel('Status dokumen', { exact: true }), 'draft');
  await expect(rows).toHaveCount(1);
  await expect(amount).toContainText('10.000.000');
  await selectOption(page.getByLabel('Status dokumen', { exact: true }), 'all');
  await selectOption(page.getByLabel('Perusahaan', { exact: true }), 'pt-real');
  await expect(rows).toHaveCount(1);
  await expect(amount).toContainText('2.000.000');
  await page.getByLabel('Cari dokumen').fill('Tengah');
  await expect(rows).toHaveCount(1);
  await page.getByRole('button', { name: 'Muat ulang', exact: true }).click();
  await expect(rows).toHaveCount(1);
  expect(f.errors).toEqual([]);
});

test('PV List-only finance sees unlisted fully approved PVs, their count and details without request access', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  f.actor.role = 'viewer';
  f.actor.access = [{ workspace: 'recap', menus: ['pvLists'] }];
  f.state.directory = f.state.directory.filter((person) => person.role === 'finance');
  f.state.companies.push({ id: 'pt-other', name: 'PT Lain', short: 'LAIN' });
  function ready(id: string, patch: Partial<Voucher> = {}) {
    const item = voucher(id, { status: 'ready', ...patch });
    item.approvals = item.approvals.map((step) => ({ ...step, status: 'approved' }));
    return item;
  }
  const incomplete = ready('incomplete');
  incomplete.approvals[2].status = 'pending';
  f.state.vouchers = [
    ready('0001'),
    ready('0002', { total: 2000000 }),
    ready('linked'),
    voucher('pending'),
    incomplete,
    ready('foreign', { companyId: 'pt-other' }),
  ];
  f.state.lists = [
    {
      id: 'existing-list',
      number: 'PVL/OP/2026/0001',
      companyId: 'pt-real',
      voucherIds: ['linked'],
      checkedById: 'routing-user',
      checkedBy: 'Routing User',
      status: 'approval',
      version: 1,
      createdAt: '2026-12-08T17:00:00Z',
      notes: '',
      history: [],
      approvals: [],
    },
  ];
  await page.goto('/easyrecap/payment-voucher/pv-list');
  const readyTab = page.getByRole('tab', { name: 'PV siap disusun', exact: true });
  await expect(page.getByRole('tab', { name: 'Daftar PV List', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await readyTab.click();
  await expect(readyTab).toHaveAttribute('aria-selected', 'true');
  await expect(readyTab).toContainText('2');
  await expect(
    page
      .getByRole('navigation', { name: 'Submenu Payment Voucher', exact: true })
      .getByRole('link'),
  ).toHaveCount(1);
  const rows = page.locator('#pv-document-list tbody tr');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('PV/OP/2026/0001');
  await expect(rows.nth(1)).toContainText('PV/OP/2026/0002');
  const summary = page.getByLabel('Ringkasan Payment Voucher', { exact: true });
  await expect(summary).toContainText('3.000.000');
  await rows.first().getByRole('button', { name: 'Rincian', exact: true }).click();
  await expect(
    page.getByRole('article', { name: 'Dokumen PV/OP/2026/0001', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit draft' })).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Kembali ke PV List', exact: true }).click();
  await page.getByLabel('Cari dokumen').fill('INV-0002');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('0002');
  await expect(summary).toContainText('2.000.000');
  await page.getByLabel('Cari dokumen').fill('');
  await page.getByRole('tab', { name: 'Daftar PV List', exact: true }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('PVL/OP/2026/0001');
  await expect(page.getByLabel('Periode pembuatan PV List', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'PV siap disusun', exact: true }).click();
  f.state.lists[0].voucherIds.push('0001');
  await page.getByRole('button', { name: 'Muat ulang', exact: true }).click();
  await expect(rows).toHaveCount(1);
  await expect(readyTab).toContainText('1');
  await expect(rows.first()).toContainText('0002');
  expect(f.errors).toEqual([]);
});

test('one logged-in account sees all its approval roles and signs the current stage without a role selector', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  f.actor.role = 'viewer';
  f.actor.access = [{ workspace: 'recap', menus: ['pvApprovals'] }];
  f.state.directory = f.state.directory.filter((person) =>
    ['checker', 'director'].includes(person.role),
  );
  f.state.directory.push({
    id: 'someone-else',
    name: 'PIC Lain',
    role: 'head',
    companyIds: ['pt-real'],
    department: 'Operasional',
  });
  const director = voucher('director', { status: 'director' });
  director.approvals = director.approvals.map((step) =>
    step.role === 'director'
      ? step
      : { ...step, personId: 'someone-else', name: 'PIC Lain', status: 'approved' },
  );
  f.state.vouchers = [
    voucher('checker'),
    director,
    voucher('foreign', {
      status: 'head',
      approvals: [{ role: 'head', personId: 'someone-else', name: 'PIC Lain', status: 'pending' }],
    }),
  ];
  await page.goto('/easyrecap/payment-voucher/approval');
  await expect(page.getByText('PV/OP/2026/checker', { exact: true })).toBeVisible();
  await expect(page.getByText('PV/OP/2026/director', { exact: true })).toBeVisible();
  await expect(page.getByText('PV/OP/2026/foreign', { exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Peran aktif', { exact: true })).toHaveCount(0);
  await page.goto('/easyrecap/payment-voucher/approval?id=director');
  await page.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Tanda tangani pengajuan PV', exact: true });
  await expect(dialog).toContainText('Routing User / Direktur');
  await dialog.getByLabel('Saya telah memeriksa rincian dan menyetujui dokumen ini.').check();
  await dialog.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(f.commands.at(-1)?.body.role).toBe('director');
  expect(f.commands.at(-1)?.path).toContain('/vouchers/director/decision');
  expect(f.errors).toEqual([]);
});
