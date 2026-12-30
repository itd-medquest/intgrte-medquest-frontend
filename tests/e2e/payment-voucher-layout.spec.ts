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
      if (path === 'approval') {
        const tabs = list.getByRole('tablist', { name: 'Tugas persetujuan' });
        const refresh = list.getByRole('button', { name: 'Muat ulang' });
        await expect(tabs).toHaveAttribute('data-variant', 'pill');
        const top = (el: HTMLElement | SVGElement) => el.getBoundingClientRect().top;
        expect(Math.abs((await tabs.evaluate(top)) - (await refresh.evaluate(top)))).toBeLessThan(
          2,
        );
        const pending = tabs.getByRole('tab', { name: 'Menunggu saya' });
        const history = tabs.getByRole('tab', { name: 'Riwayat saya' });
        await expect(pending).toHaveAttribute('aria-selected', 'true');
        await history.click();
        await expect(history).toHaveAttribute('aria-selected', 'true');
        if (mobile) {
          await page.setViewportSize({ width: 320, height: 810 });
          expect(Math.abs((await tabs.evaluate(top)) - (await refresh.evaluate(top)))).toBeLessThan(
            2,
          );
          await page.setViewportSize({ width: 390, height: 844 });
        }
        await pending.click();
      }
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

test('mobile approval keeps long identifiers, amount, review and decisions within the screen', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  f.state.companies[0].name = 'PT Mylab Prima Inovatif';
  f.state.vouchers = [
    voucher('0002', {
      number: 'PV/PT-MYLAB-PRIMA-INOVATIF/2026/0002',
      vendor: 'PT Mitra Layanan Indonesia',
      total: 22495490,
      subtotal: 22495490,
    }),
  ];
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/easyrecap/payment-voucher/approval');
  const task = page.locator('#pv-document-list tbody tr').first();
  const review = task.getByRole('button', { name: 'Review' });
  await expect(review).toBeVisible();
  const fits = (el: HTMLElement | SVGElement) => {
    const rect = el.getBoundingClientRect();
    return rect.left >= -1 && rect.right <= innerWidth + 1 && el.scrollWidth <= el.clientWidth + 1;
  };
  for (const width of [390, 430, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect.poll(() => task.evaluate(fits)).toBe(true);
    expect(await review.evaluate(fits)).toBe(true);
    expect(await page.getByRole('tablist', { name: 'Tugas persetujuan' }).evaluate(fits)).toBe(
      true,
    );
    expect(await page.locator('#pv-filter-company').evaluate(fits)).toBe(true);
    await page.screenshot({ path: 'tmp/approval-list-' + width + '.png' });
    await task.screenshot({ path: 'tmp/approval-task-' + width + '.png' });
  }
  await review.click();
  const confirm = page.locator('#pv-checker-reviewed');
  await expect(confirm).toBeVisible();
  await page.screenshot({ path: 'tmp/approval-detail.png' });
  const approve = page.getByRole('button', { name: 'Tanda tangani & setujui', exact: true });
  expect(await approve.evaluate(fits)).toBe(true);
  await confirm.check();
  await approve.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Batal' }).focus();
  await dialog.screenshot({ path: 'tmp/approval-sign.png' });
  expect(await dialog.evaluate(fits)).toBe(true);
  await dialog.getByRole('button', { name: 'Batal' }).click();
  await page.getByRole('button', { name: 'Kembalikan', exact: true }).click();
  await expect(dialog.getByLabel('Alasan pengembalian')).toBeVisible();
  expect(await dialog.evaluate(fits)).toBe(true);
  expect(f.errors).toEqual([]);
});

test('mobile approval history groups decisions by document without changing desktop rows', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  f.state.companies[0].name = 'PT Mylab Prima Inovatif';
  const pv = voucher('0001', {
    number: 'PV/PT-MYLAB-PRIMA-INOVATIF/2026/0001',
    vendor: 'CV WISNU CAHAYA LABEL',
    total: 40098123,
    subtotal: 40098123,
    status: 'ready',
  });
  f.state.vouchers = [
    {
      ...pv,
      approvals: pv.approvals.map((step) => ({
        ...step,
        status: 'approved',
        at: '2026-12-18T03:00:00Z',
      })),
    },
    voucher('0002', {
      status: 'returned',
      approvals: [
        { role: 'checker', personId: 'routing-user', name: 'Routing User', status: 'returned' },
      ],
    }),
  ];
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/easyrecap/payment-voucher/approval');
  await page.getByRole('tab', { name: 'Riwayat saya' }).click();
  const history = page.getByRole('list', { name: 'Riwayat persetujuan' });
  await expect(history.getByRole('button', { name: 'Review' })).toHaveCount(2);
  await expect(history.getByText('Saya setujui')).toHaveCount(3);
  await expect(history.getByText('Saya kembalikan')).toHaveCount(1);
  await expect(history.getByText(pv.number)).toHaveCount(1);
  for (const width of [390, 320, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await expect
      .poll(() =>
        history.evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth,
        ),
      )
      .toBe(true);
    await history.screenshot({ path: 'tmp/approval-history-' + width + '.png' });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(history).toBeHidden();
  await expect(page.getByRole('button', { name: 'Review', exact: true })).toHaveCount(4);
  await page.setViewportSize({ width: 390, height: 844 });
  await selectOption(page.locator('#pv-filter-status'), 'approved');
  await expect(history.getByRole('button', { name: 'Review' })).toHaveCount(1);
  await expect(history.getByText('Saya kembalikan')).toHaveCount(0);
  await history.getByRole('button', { name: 'Review' }).click();
  await expect(page).toHaveURL(/id=0001/);
  expect(f.errors).toEqual([]);
});

test('mobile document cards keep references, totals and detail actions in view', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  f.state.companies[0].name = 'PT Mylab Prima Inovatif';
  const pv = voucher('linked', {
    vendor: 'CV WISNU CAHAYA LABEL',
    number: 'PV/PT-MYLAB-PRIMA-INOVATIF/2026/0001',
    status: 'ready',
    total: 40098123,
  });
  pv.approvals.forEach((step) => (step.status = 'approved'));
  f.state.vouchers = [
    pv,
    { ...pv, id: 'available', number: 'PV/PT-MYLAB-PRIMA-INOVATIF/2026/0002' },
  ];
  f.state.lists = [
    {
      id: 'existing-list',
      number: 'PVL/PT-MYLAB-PRIMA-INOVATIF/2026/0001',
      companyId: 'pt-real',
      voucherIds: ['linked'],
      checkedById: 'routing-user',
      checkedBy: 'Routing User',
      status: 'processing',
      version: 1,
      createdAt: '2026-12-08T17:00:00Z',
      notes: '',
      history: [],
      approvals: [],
    },
  ];
  for (const path of ['pengajuan', 'pv-list', 'proses-pembayaran']) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/easyrecap/payment-voucher/' + path);
    const list = page.locator('#pv-document-list');
    const card = list.locator('tbody tr').first();
    await expect(card).toContainText('40.098.123');
    for (const width of [390, 320, 430]) {
      await page.setViewportSize({ width, height: 844 });
      await expect
        .poll(() =>
          card.evaluate(
            (el) =>
              el.scrollWidth <= el.clientWidth + 1 &&
              el.getBoundingClientRect().right <= innerWidth,
          ),
        )
        .toBe(true);
      const summary = page.getByLabel('Ringkasan Payment Voucher', { exact: true });
      const cards = summary.locator('[data-slot=card]');
      await expect(cards).toHaveCount(3);
      await expect
        .poll(() =>
          cards.evaluateAll((elements) =>
            elements.every(
              (el) =>
                el.getBoundingClientRect().top === elements[0].getBoundingClientRect().top &&
                el.scrollWidth <= el.clientWidth + 1 &&
                el.querySelector('strong')!.scrollWidth <=
                  el.querySelector('strong')!.clientWidth + 1,
            ),
          ),
        )
        .toBe(true);
      await summary.screenshot({ path: 'tmp/approval-summary-' + path + '-' + width + '.png' });
      await expect(card.getByRole('button', { name: 'Rincian' })).toBeVisible();
      if (width !== 430)
        await list.screenshot({ path: 'tmp/approval-' + path + '-' + width + '.png' });
    }
    if (path === 'pv-list') {
      await page.getByRole('tab', { name: 'PV siap disusun' }).click();
      await expect(card).toContainText('0002');
    }
    await card.getByRole('button', { name: 'Rincian' }).click();
    await expect(page).toHaveURL(/\?id=/);
  }
  expect(f.errors).toEqual([]);
});

test('mobile summary keeps mixed currencies separate and status filters usable', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  f.state.vouchers = [
    voucher('one', { total: 2100000000 }),
    voucher('two', { currency: 'CNY', total: 250.75, status: 'draft' }),
  ];
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/easyrecap/payment-voucher/pengajuan');
  const summary = page.getByLabel('Ringkasan Payment Voucher', { exact: true });
  const total = summary.locator('strong').first();
  await expect(total).toContainText('2.100.000.000');
  await expect(total).toContainText('CNY');
  await summary.screenshot({ path: 'tmp/approval-summary-mixed.png' });
  await summary.getByRole('button', { name: 'Filter Menunggu persetujuan' }).click();
  await expect(page.locator('#pv-document-list tbody tr')).toHaveCount(1);
  await summary.getByRole('button', { name: 'Filter Nilai pengajuan' }).click();
  await expect(page.locator('#pv-document-list tbody tr')).toHaveCount(2);
});

test('dark mobile cards keep actions clear of totals and the creation icons visible', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('intgrte-theme', 'dark'));
  const f = await paymentVoucherAPI(page);
  f.state.vouchers = [
    voucher('done', { status: 'ready', payment: { status: 'done' }, total: 40098123 }),
    voucher('draft', { status: 'draft', total: 123456789012 }),
  ];
  await page.goto('/easyrecap/payment-voucher/pengajuan');
  const sidebar = page.locator('#workspace-sidebar');
  const centered = () =>
    sidebar.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const logo = el.querySelector('[aria-label="intgrte beranda"]')!.getBoundingClientRect();
      return Math.abs(logo.left + logo.width / 2 - box.left - box.width / 2);
    });
  await expect.poll(centered).toBeLessThan(2);
  await page.getByLabel('Ciutkan sidebar').click();
  await expect.poll(centered).toBeLessThan(2);
  for (const width of [390, 320, 430]) {
    await page.setViewportSize({ width, height: 844 });
    const cards = page.locator('#pv-document-list tbody tr');
    await expect(cards).toHaveCount(2);
    for (const card of await cards.all()) {
      await expect(card.getByRole('button')).toHaveCount(2);
      await expect
        .poll(() =>
          card.evaluate((el) => {
            const amount = el.querySelector('td:nth-child(3)')!;
            const rect = amount.getBoundingClientRect();
            return (
              amount.scrollWidth <= amount.clientWidth + 1 &&
              [...el.querySelectorAll('button')].every((btn) => {
                const action = btn.getBoundingClientRect();
                return (
                  action.right <= el.getBoundingClientRect().right &&
                  (action.left >= rect.right || action.top >= rect.bottom)
                );
              })
            );
          }),
        )
        .toBe(true);
    }
  }
  await page.getByLabel('Buka navigasi').click();
  await expect.poll(centered).toBeLessThan(2);
  await page.getByLabel('Tutup navigasi').click();
  await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
  for (const icon of ['.lucide-cloud-upload', '.lucide-pencil']) {
    const svg = page.getByRole('dialog').locator(icon);
    await expect(svg).toBeVisible();
    expect(
      await svg.evaluate(
        (el) => getComputedStyle(el).color !== getComputedStyle(el.parentElement!).backgroundColor,
      ),
    ).toBe(true);
  }
});
