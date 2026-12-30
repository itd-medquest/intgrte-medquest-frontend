import { expect, test } from '@playwright/test';
import { paymentVoucherAPI } from '../helpers/payment-voucher-api';
import type { PVList, TrackingEvent, Voucher } from '../../src/features/payment-voucher/types';

function voucher(id: string, status?: PVList['status']): Voucher {
  return {
    id,
    number: `PV/OP/2026/${id}`,
    companyId: 'pt-real',
    department: 'Operasional',
    vendor: `Vendor ${id}`,
    invoiceNumber: `INV-${id}`,
    date: '2026-12-01',
    dueDate: '2026-12-20',
    description: 'Pembayaran vendor',
    subtotal: 1000000,
    tax: 0,
    total: 1000000,
    fileName: 'invoice.pdf',
    sourceKind: 'manual',
    requesterId: 'routing-user',
    requester: 'Routing User',
    status: 'ready',
    version: 4,
    createdAt: '2026-12-01T03:00:00Z',
    history: [],
    approvals: (['requester', 'checker', 'head', 'director'] as const).map((role) => ({
      role,
      personId: 'routing-user',
      name: 'Routing User',
      status: 'approved',
    })),
    payment: status ? { status } : undefined,
  };
}

for (const mobile of [false, true])
  test(`Pengajuan PV shows shared requests without granting requester actions (${mobile ? 'mobile' : 'desktop'})`, async ({ page }) => {
    const f = await paymentVoucherAPI(page);
    f.actor.role = 'employee';
    f.actor.access = [{ workspace: 'recap', menus: ['pvRequests'] }];
    f.state.directory = f.state.directory.filter((person) => person.role === 'finance');
    const shared: Voucher = {
      ...voucher('shared'),
      requesterId: 'peer',
      requester: 'Pengaju Lain',
      status: 'returned',
      approvals: [],
    };
    f.state.vouchers = [shared, { ...voucher('outside'), companyId: 'pt-other' }];
    await page.setViewportSize({ width: mobile ? 390 : 1600, height: 1000 });
    await page.goto('/easyrecap/payment-voucher/pengajuan');
    const row = page.getByRole('row').filter({ hasText: 'INV-shared' });
    await expect(row.getByText('Pengaju: Pengaju Lain')).toBeVisible();
    await expect(page.getByText(/INV-outside/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Buat pengajuan' })).toHaveCount(0);
    await row.getByRole('button', { name: 'Rincian' }).click();
    await expect(page.getByRole('tab', { name: 'Invoice sumber' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Perbaiki|Edit draft|Tanda tangani/ })).toHaveCount(0);
    expect(f.commands).toEqual([]);
    expect(f.errors).toEqual([]);
  });

for (const mobile of [false, true])
  test(`requester with only Pengajuan PV sees downstream status and complete history (${mobile ? 'mobile dark' : 'desktop light'})`, async ({
    page,
  }) => {
    const f = await paymentVoucherAPI(page);
    f.actor.role = 'viewer';
    f.actor.access = [{ workspace: 'recap', menus: ['pvRequests'] }];
    f.state.directory = f.state.directory.filter((person) => person.role === 'requester');
    await page.setViewportSize({ width: mobile ? 390 : 1600, height: 1000 });
    await page.addInitScript(
      (theme) => localStorage.setItem('intgrte-theme', theme),
      mobile ? 'dark' : 'light',
    );
    f.state.vouchers = [
      voucher('not-listed'),
      voucher('list-draft', 'draft'),
      voucher('listed', 'approval'),
      voucher('returned', 'returned'),
      voucher('processing', 'processing'),
      voucher('done', 'done'),
      { ...voucher('request-draft'), status: 'draft', approvals: [] },
    ];
    const actions = [
      'Masuk List: PV diajukan untuk approval Services dan Direktur',
      'PV List dikembalikan ke Admin PV List',
      'Masuk List: PV List direvisi dan diajukan kembali',
      'PV List disetujui dan ditandatangani',
      'PV List disetujui dan ditandatangani',
      'Pembayaran Diproses',
      'Pembayaran Selesai',
    ];
    const history: TrackingEvent[] = actions.map((action, index) => ({
      id: `pv-list:${index}`,
      action,
      version: index < 2 ? 1 : 2,
      documentNumber: 'PVL/OP/2026/0001',
      actor: index === 4 ? 'Director PIC' : 'Finance PIC',
      role: index === 4 ? 'director' : index === 3 || index === 6 ? 'services' : 'finance',
      at: `2026-12-15T03:00:0${index}Z`,
      note: index === 1 ? 'Mohon periksa rekening tujuan pembayaran.' : undefined,
    }));
    f.state.vouchers.find((item) => item.id === 'done')!.history = history;
    f.state.lists = [];
    await page.goto('/easyrecap/payment-voucher/pengajuan');
    await expect(
      page
        .getByRole('button', { name: /Siap disusun ke PV List/ })
        .locator('..')
        .locator('strong'),
    ).toHaveText('1');
    const row = (id: string) => page.getByRole('row').filter({ hasText: `INV-${id}` });
    for (const id of ['not-listed', 'list-draft', 'request-draft'])
      await expect(row(id).getByLabel(/^Proses lanjutan:/)).toHaveCount(0);
    for (const [id, label] of [
      ['listed', 'Masuk List'],
      ['returned', 'Dikembalikan Finance'],
      ['processing', 'Pembayaran Diproses'],
      ['done', 'Pembayaran Selesai'],
    ]) {
      await expect(row(id).getByText('Approval lengkap', { exact: true })).toBeVisible();
      await expect(row(id).getByLabel(`Proses lanjutan: ${label}`, { exact: true })).toBeVisible();
    }
    for (const label of ['PV List', 'Proses Pembayaran', 'Approval'])
      await expect(page.getByRole('link', { name: label, exact: true })).toHaveCount(0);
    await expect(page.getByText('Diproses Finance', { exact: true })).toHaveCount(0);
    await page.screenshot({
      path: `tmp/pv-progress-${mobile ? 'mobile-dark' : 'desktop-light'}.png`,
    });
    f.state.vouchers.find((item) => item.id === 'listed')!.payment = { status: 'processing' };
    await page.getByRole('button', { name: 'Muat ulang', exact: true }).click();
    await expect(
      row('listed').getByLabel('Proses lanjutan: Pembayaran Diproses', { exact: true }),
    ).toBeVisible();
    await row('done').getByRole('button', { name: 'Rincian', exact: false }).click();
    await expect(
      page.getByLabel('Proses lanjutan: Pembayaran Selesai', { exact: true }),
    ).toBeVisible();
    const activity = page.getByRole('region', { name: 'Riwayat aktivitas', exact: true });
    await expect(activity.getByRole('listitem')).toHaveCount(5);
    await expect(activity).toContainText('Pembayaran Selesai');
    await expect(activity).toContainText('Pembayaran Diproses');
    await expect(activity).toContainText('PVL/OP/2026/0001 / Versi 2');
    await expect(activity).toContainText('Director PIC');
    await activity.scrollIntoViewIfNeeded();
    await activity.screenshot({
      path: `tmp/pv-progress-history-${mobile ? 'mobile-dark' : 'desktop-light'}.png`,
    });
    await activity.getByRole('button', { name: /berikutnya/ }).click();
    await expect(activity.getByRole('listitem')).toHaveCount(2);
    await expect(
      activity.getByRole('note', { name: 'Alasan pengembalian', exact: true }),
    ).toContainText('Mohon periksa rekening tujuan pembayaran.');
    await expect(activity).toContainText('PVL/OP/2026/0001 / Versi 1');
    expect(f.state.lists).toEqual([]);
    expect(f.commands).toEqual([]);
    expect(f.errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
