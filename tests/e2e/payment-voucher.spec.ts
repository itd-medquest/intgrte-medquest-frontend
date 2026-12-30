import { selectOption } from '../helpers/select-option';
import { expect, test, type Page } from '@playwright/test';
import { paymentVoucherAPI } from '../helpers/payment-voucher-api';
import { workspaceRoutingApi } from '../helpers/workspace-routing-api';
import { confirmPVChecker } from '../helpers/confirm-pv-checker';
const root = '/easyrecap/payment-voucher';
async function checkRowIcon(page: Page, name: string) {
  const icon = page.getByRole('button', { name, exact: true });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 850 });
    await expect(icon).toBeVisible();
    await expect(icon).toHaveText('');
    const details = await page
      .getByRole('button', { name: 'Rincian', exact: true })
      .first()
      .boundingBox();
    const action = await icon.boundingBox();
    expect(action!.x).toBeGreaterThan(details!.x + details!.width);
    expect(action!.x + action!.width).toBeLessThanOrEqual(width);
    expect(
      Math.abs(action!.y + action!.height / 2 - details!.y - details!.height / 2),
    ).toBeLessThan(2);
  }
}
async function upload(page: Page, count = 1) {
  await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
  await page.getByLabel('Pilih invoice vendor').setInputFiles(
    Array.from({ length: count }, (_, i) => ({
      name: `invoice-${i + 1}.pdf`,
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF synthetic'),
    })),
  );
  return page.getByRole('dialog', { name: 'Konfirmasi Payment Voucher', exact: true });
}
async function approve(page: Page) {
  await confirmPVChecker(page);
  await page.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Saya telah memeriksa rincian dan menyetujui dokumen ini.').check();
  await dialog.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }).click();
  await expect(dialog).toBeHidden();
}
test('operational start clears only obsolete PV storage; multi-invoice draft persists through API and reload', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('intgrte.pv-prototype.v1:routing-user', 'demo');
    localStorage.setItem('intgrte.pv-prototype.assignments.v1', 'demo');
    localStorage.setItem('unrelated', 'retained');
  });
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`${root}/pengajuan`);
  await expect(page.getByRole('button', { name: 'Buat pengajuan', exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem('intgrte.pv-prototype.v1:routing-user')),
  ).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('unrelated'))).toBe('retained');
  await expect(page.getByRole('button', { name: 'Gunakan invoice contoh' })).toHaveCount(0);
  const dialog = await upload(page, 2);
  await expect(dialog).toBeVisible();
  await expect.poll(async () => (await dialog.boundingBox())?.width ?? 0).toBeGreaterThan(1500);
  await dialog.getByRole('button', { name: 'Lihat invoice sumber' }).click();
  const source = page.getByRole('dialog', { name: 'Invoice sumber', exact: true });
  const preview = source.locator('iframe[title]');
  await expect(preview).toBeVisible();
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1600, height: 1000 },
  ]) {
    await page.setViewportSize(viewport);
    await expect
      .poll(() => preview.evaluate((el) => el.clientHeight))
      .toBeGreaterThan(viewport.height * 0.65);
    await expect
      .poll(() => source.evaluate((el) => el.scrollHeight - el.clientHeight))
      .toBeLessThanOrEqual(1);
  }
  await source.getByRole('button', { name: 'Tutup', exact: true }).click();
  await dialog.getByText('Data invoice sumber (2)', { exact: true }).click();
  await expect(
    dialog
      .getByRole('group', { name: 'Rincian invoice 2', exact: true })
      .getByLabel('Nomor invoice', { exact: true }),
  ).toHaveValue('INV-1');
  await expect(dialog.getByLabel('Nomor rekening penerima')).toHaveValue('0012345678');
  await dialog.getByRole('button', { name: 'Simpan draft', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/id=pv-real/);
  expect(f.commands[0].body.invoices).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ sourceId: 'source-1' }),
      expect.objectContaining({ sourceId: 'source-2' }),
    ]),
  );
  await page.reload();
  await expect(
    page.getByRole('article', { name: 'Dokumen PV/OP/2026/0001', exact: true }),
  ).toContainText('Pembelian alat 2');
  await page.getByRole('tab', { name: 'Invoice sumber', exact: true }).click();
  const savedPreview = page.locator('iframe[title]');
  await expect(savedPreview).toBeVisible();
  for (const viewport of [
    { width: 1470, height: 800 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await expect
      .poll(() => savedPreview.evaluate((el) => Math.round(el.getBoundingClientRect().height)))
      .toBe(Math.round(viewport.height * 0.8));
  }
  expect(f.errors).toEqual([]);
});

test('request, head, director, checked by, single-PT list, parallel approvals and Services completion use server commands', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  await page.goto(`${root}/pengajuan`);
  const dialog = await upload(page);
  await dialog.getByLabel('Saya telah memeriksa invoice dan rincian pengajuan.').check();
  await dialog.getByRole('button', { name: 'Tanda tangani & ajukan', exact: true }).click();
  await expect(dialog).toBeHidden();
  for (const name of ['Head Departemen', 'Direktur', 'Checked by']) {
    await page.goto(`${root}/approval?id=pv-real`);
    await expect(
      page
        .getByText('Menunggu ' + (name === 'Head Departemen' ? 'Head Dept.' : name), {
          exact: true,
        })
        .first(),
    ).toBeVisible();
    await approve(page);
  }
  expect(f.commands.filter((c) => c.path.endsWith('/decision')).map((c) => c.body.role)).toEqual([
    'head',
    'director',
    'checker',
  ]);
  await page.goto(`${root}/pv-list`);
  await page.getByRole('tab', { name: 'PV siap disusun', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'PV siap disusun', exact: true })).toContainText('1');
  await expect(page.locator('#pv-document-list tbody tr')).toHaveCount(1);
  f.actor.employeeCode = null;
  await page.getByRole('button', { name: 'Buat PV List', exact: true }).click();
  const list = page.getByRole('dialog', { name: 'Buat PV List', exact: true });
  await list.getByRole('button', { name: 'Tambah PV ke BCA', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Tambah PV ke BCA', exact: true });
  await picker.getByLabel(/Pilih Vendor Operasional/).check();
  await picker.getByRole('button', { name: 'Simpan', exact: true }).click();
  await list.getByRole('button', { name: 'Tanda tangani & ajukan PV List' }).click();
  const code = page.getByRole('dialog', { name: 'Lengkapi kode karyawan', exact: true });
  await expect(code).toBeVisible();
  expect(f.commands.filter((command) => command.path === '/lists')).toHaveLength(0);
  await code.getByLabel('Kode karyawan', { exact: true }).fill('ru');
  await code.getByRole('button', { name: /Simpan/ }).click();
  await expect(list).toBeHidden();
  await page.getByRole('button', { name: 'Kembali ke PV List', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'PV siap disusun', exact: true })).toContainText('0');
  await expect(page.locator('#pv-document-list tbody tr')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Daftar PV List', exact: true }).click();
  await expect(page.locator('#pv-document-list tbody tr')).toHaveCount(1);
  for (const name of ['Services', 'Direktur']) {
    await page.goto(`${root}/approval?id=pvl-real`);
    await approve(page);
  }
  await page.goto(`${root}/proses-pembayaran?id=pvl-real`);
  await page.getByRole('button', { name: 'Tandai Selesai', exact: true }).click();
  const complete = page.getByRole('dialog');
  await complete.getByLabel('Transfer untuk PV List ini sudah selesai.').check();
  await complete.getByRole('button', { name: 'Tandai Selesai', exact: true }).click();
  await expect(complete).toBeHidden();
  expect(f.state.lists[0].status).toBe('done');
  await page.reload();
  await expect(page.getByText('Selesai', { exact: true }).first()).toBeVisible();
  expect(f.commands.at(-1)?.body).toMatchObject({ confirmed: true, version: 1 });
  // A requester sees payment metadata for their PV without access to the containing list.
  f.state.lists = [];
  f.state.vouchers[0].history.push({
    id: 'pic-handover',
    actor: 'Admin Pengatur',
    actorRole: 'super_admin',
    role: 'checker',
    action: 'PIC Checked by diperbarui',
    at: '2026-12-08T03:00:00Z',
    version: 1,
    note: 'PIC Lama → Routing User. Mengikuti penugasan terbaru di User Management.',
  });
  await page.goto(`${root}/pengajuan?id=pv-real`);
  await expect(page.getByText('Admin Pengatur / Super Admin', { exact: true })).toBeVisible();
  await expect(page.getByText('PIC Checked by diperbarui', { exact: true })).toBeVisible();
  const paidDocument = page.getByRole('article', { name: 'Dokumen PV/OP/2026/0001', exact: true });
  await expect(paidDocument.getByLabel(/^Paid Date \d/)).toBeVisible();
  await expect(
    paidDocument
      .getByRole('table', { name: 'Lima tanda tangan PV', exact: true })
      .getByRole('img', { name: 'QR persetujuan Routing User', exact: true }),
  ).toHaveCount(5);
  await page.evaluate(() => {
    window.print = () =>
      document.body.setAttribute(
        'data-printed',
        String(
          document.querySelectorAll('body > [aria-hidden="true"] article img[data-qr]').length,
        ),
      );
  });
  await page.getByRole('button', { name: 'Cetak PV' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-printed', '5');
  await page.screenshot({ path: 'tmp/pv-operational-complete.png', fullPage: true });
  await page.goto(`${root}/pengajuan`);
  await checkRowIcon(page, 'Cetak PV');
  expect(f.errors).toEqual([]);
});

test('approval waits for the actual signer to save an employee code and resumes once', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  await page.goto(`${root}/pengajuan`);
  const form = await upload(page);
  await form.getByLabel('Saya telah memeriksa invoice dan rincian pengajuan.').check();
  await form.getByRole('button', { name: 'Tanda tangani & ajukan', exact: true }).click();
  await expect(form).toBeHidden();
  f.actor.employeeCode = null;
  await page.goto(`${root}/approval?id=pv-real`);
  await confirmPVChecker(page);
  await page.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }).click();
  const decision = page.getByRole('dialog', { name: 'Tanda tangani pengajuan PV', exact: true });
  await decision.getByLabel('Saya telah memeriksa rincian dan menyetujui dokumen ini.').check();
  await decision.getByRole('button', { name: 'Tanda tangani & setujui', exact: true }).click();
  const code = page.getByRole('dialog', { name: 'Lengkapi kode karyawan', exact: true });
  await expect(code).toBeVisible();
  expect(f.commands.filter((command) => command.path.endsWith('/decision'))).toHaveLength(0);
  await code.getByLabel('Kode karyawan', { exact: true }).fill('fin-01');
  await code.getByRole('button', { name: /Simpan/ }).click();
  await expect(code).toBeHidden();
  await expect(decision).toBeHidden();
  expect(f.actor.employeeCode).toBe('FIN-01');
  await expect
    .poll(() => f.commands.filter((command) => command.path.endsWith('/decision')))
    .toHaveLength(1);
  expect(f.errors).toEqual([]);
});

test('mobile and reduced motion preserve sidebar navigation and public approval verification needs no session', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.goto(`${root}/approval`);
  await expect(page.getByRole('heading', { name: 'Approval', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.route('**/api/payment-voucher-verifications/*', (route) =>
    route.fulfill({
      json: {
        valid: true,
        name: 'PIC Operasional',
        role: 'checker',
        documentNumber: 'PV/OP/2026/0001',
        version: 1,
        approvedAt: '2026-12-08T02:00:00Z',
        employeeCode: 'FIN-01',
        documentKind: 'voucher',
        timeZone: 'Asia/Jakarta',
        vouchers: [
          {
            referenceNumber: '0001',
            documentNumber: 'PV/OP/2026/0001',
            submittedAt: '2026-12-08T01:00:00Z',
          },
        ],
      },
    }),
  );
  await page.goto('/payment-voucher/verify/11111111-1111-4111-8111-111111111111');
  await expect(page.getByText('Persetujuan valid', { exact: true })).toBeVisible();
  await expect(page.getByText('PIC Operasional', { exact: true })).toBeVisible();
  expect(f.errors).toEqual([]);
});

test('Super Admin saves actual per-PT approval assignments to the backend', async ({ page }) => {
  const f = await workspaceRoutingApi(page);
  const target = {
    id: 'actual-user',
    name: 'Finance PIC',
    email: 'finance@pv.example.test',
    role: 'viewer',
    active: true,
  };
  await page.route('**/api/users', (route) => route.fulfill({ json: [f.actor, target] }));
  let saved: unknown;
  let conflict = true;
  await page.route('**/api/payment-vouchers/assignments/actual-user', async (route) => {
    if (route.request().method() === 'POST') {
      if (conflict)
        return route.fulfill({
          status: 409,
          json: {
            error: 'Penugasan berubah. Muat ulang lalu simpan kembali.',
          },
        });
      saved = route.request().postDataJSON();
      return route.fulfill({ json: { ok: true } });
    }
    return route.fulfill({
      json: {
        companies: [{ id: 'actual-pt', name: 'PT Operasional', short: 'OP' }],
        assignment: { userId: target.id, name: target.name, menus: [], scopes: [], version: 2 },
      },
    });
  });
  await page.goto('/easyrecap/user-management');
  await page.getByRole('button', { name: 'Atur Payment Voucher Finance PIC', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Penugasan Payment Voucher', exact: true });
  await dialog.getByLabel('PT Operasional', { exact: true }).check();
  await dialog.getByLabel('Checked by', { exact: true }).check();
  await expect(dialog.getByLabel('Approval', { exact: true })).toBeChecked();
  await dialog.getByRole('button', { name: 'Simpan penugasan', exact: true }).click();
  await expect(dialog.getByRole('alert').filter({ hasText: 'Penugasan berubah' })).toBeVisible();
  await expect(dialog.getByLabel('Checked by', { exact: true })).toBeChecked();
  expect(saved).toBeUndefined();
  conflict = false;
  await dialog.getByRole('button', { name: 'Simpan penugasan', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(saved).toEqual({
    version: 2,
    menus: ['pvApprovals'],
    scopes: [{ companyId: 'actual-pt', department: 'Operasional', roles: ['checker'] }],
  });
  expect(f.errors).toEqual([]);
});

test('approval-only users see their permitted submenu and do not load the general company catalog', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  f.actor.role = 'viewer';
  f.actor.access = [{ workspace: 'recap', menus: ['pvApprovals'] }];
  f.state.directory = f.state.directory.filter((person) => person.role === 'checker');
  await page.goto(`${root}/approval`);
  await expect(page.getByRole('heading', { name: 'Approval', exact: true })).toBeVisible();
  const sidebar = page.getByRole('navigation', { name: 'Submenu Payment Voucher', exact: true });
  await expect(sidebar.getByRole('link', { name: 'Approval', exact: true })).toBeVisible();
  await expect(sidebar.getByRole('link', { name: 'Pengajuan PV', exact: true })).toHaveCount(0);
  await expect(sidebar.getByRole('link', { name: 'PV List', exact: true })).toHaveCount(0);
  expect(f.reads).not.toContain('/branches');
  expect(f.reads).not.toContain('/dashboard');
  expect(f.errors).toEqual([]);
});

test('new approval menu access appears in an existing session and revoked access is applied on focus', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  f.actor.role = 'viewer';
  f.actor.access = [{ workspace: 'recap', menus: ['receipts'] }];
  f.state.directory = f.state.directory.filter((person) => person.role === 'checker');
  await page.goto('/easyrecap/penerimaan-penjualan');
  await expect(
    page.getByRole('heading', { name: 'Penerimaan Penjualan.', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Payment Voucher', exact: true })).toHaveCount(0);
  f.actor.access = [{ workspace: 'recap', menus: ['receipts', 'pvApprovals'] }];
  // Refresh remote access changes when returning to the workspace.
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByRole('button', { name: 'Payment Voucher', exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole('button', { name: 'Payment Voucher', exact: true }).click();
  await page.getByRole('link', { name: 'Approval', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Approval', exact: true })).toBeVisible();
  f.actor.access = [{ workspace: 'recap', menus: ['receipts'] }];
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(
    page.getByRole('heading', { name: 'Akses tidak diizinkan', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Payment Voucher', exact: true })).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Kembali ke halaman yang dapat diakses', exact: true })
    .click();
  await expect(page).toHaveURL(/\/easyrecap\/penerimaan-penjualan$/);
  expect(f.errors).toEqual([]);
});

test('a secondary PIC sees a shared approval task and can approve once', async ({ page }) => {
  const f = await paymentVoucherAPI(page);
  await page.goto(root + '/pengajuan');
  const dialog = await upload(page);
  await dialog.getByLabel('Saya telah memeriksa invoice dan rincian pengajuan.').check();
  await dialog.getByRole('button', { name: 'Tanda tangani & ajukan', exact: true }).click();
  await expect(dialog).toBeHidden();
  for (const role of ['head', 'director']) {
    await page.goto(root + '/approval?id=pv-real');
    await approve(page);
    expect(f.commands.at(-1)?.body.role).toBe(role);
  }
  const checker = f.state.vouchers[0].approvals.find((item) => item.role === 'checker')!;
  checker.personId = 'other-checker';
  checker.name = 'Checker Lain';
  checker.eligibleApprovers = [
    { personId: 'other-checker', name: 'Checker Lain' },
    { personId: 'routing-user', name: 'Routing User' },
  ];
  f.state.directory = f.state.directory.filter((person) => person.role === 'checker');
  await page.goto(root + '/approval');
  await expect(page.getByText('PV/OP/2026/0001', { exact: true })).toBeVisible();
  await page.goto(root + '/approval?id=pv-real');
  await expect(page.getByText('Checker Lain / Routing User', { exact: true })).toBeVisible();
  await approve(page);
  expect(f.commands.at(-1)?.body.role).toBe('checker');
  expect(f.state.vouchers[0].status).toBe('ready');
});

test('supporting files stay separate and incorrect fields receive focus before manual submission', async ({
  page,
}) => {
  const fixture = await paymentVoucherAPI(page);
  await page.route('**/api/payment-vouchers/attachments', (route) =>
    route.fulfill({ json: { sourceId: 'support-1', name: 'email.pdf' } }),
  );
  await page.goto(`${root}/pengajuan`);
  const dialog = await upload(page);
  await dialog.getByLabel('Lampiran tambahan (opsional)').setInputFiles({
    name: 'email.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF synthetic'),
  });
  await expect(dialog.getByLabel('Unduh email.pdf')).toBeVisible();
  const check = dialog.locator('#pv-reviewed');
  const submit = dialog.getByRole('button', { name: 'Tanda tangani & ajukan', exact: true });
  await dialog.getByText('Data invoice sumber (1)', { exact: true }).click();
  const number = dialog.getByLabel('Nomor invoice', { exact: true });
  await number.fill('');
  await dialog.getByLabel('Subtotal', { exact: true }).fill('');
  await dialog.getByText('Data invoice sumber (1)', { exact: true }).click();
  await check.check();
  await submit.click();
  await expect(number).toBeFocused();
  await expect(number).toBeInViewport();
  await number.fill('REF-EMAIL');
  await check.check();
  await submit.click();
  await expect(dialog).toBeHidden();
  expect(fixture.commands[0].body.attachmentIds).toEqual(['support-1']);
  expect(fixture.commands[0].body.invoices).toHaveLength(1);
  expect(fixture.commands[0].body.invoices).toEqual([expect.objectContaining({ subtotal: 0 })]);
});

test('manual identity above the voucher uses the form number, Paid To and Jakarta date', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${root}/pengajuan`);
  await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
  await page.getByRole('button', { name: 'Isi manual', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Konfirmasi Payment Voucher' });
  const number = dialog.getByLabel('Nomor referensi', { exact: true });
  await expect(number).toHaveAttribute('placeholder', /Contoh: INV/);
  await dialog.locator('#pv-purchase-form').fill('KW/123');
  await expect(number).toHaveAttribute('placeholder', 'KW/123');
  await dialog.getByLabel('Description Recorded baris 1', { exact: true }).fill('Operasional');
  await dialog.getByLabel('Amount Recorded baris 1', { exact: true }).fill('50000');
  await dialog.locator('#pv-paidto-name').fill('PT ABC');
  await expect(dialog.getByLabel('Vendor atau penerima', { exact: true })).toHaveAttribute(
    'placeholder',
    'PT ABC',
  );
  await dialog.locator('#pv-reviewed').check();
  await dialog.getByRole('button', { name: 'Tanda tangani & ajukan', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(f.commands[0].body.invoices).toMatchObject([
    {
      invoiceNumber: 'KW/123',
      vendor: 'PT ABC',
      date: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(new Date()),
      dueDate: '',
    },
  ]);
});
test('OCR keeps the vendor, date and invoice number when the form and recipient differ', async ({
  page,
}) => {
  const f = await paymentVoucherAPI(page);
  await page.goto(`${root}/pengajuan`);
  const dialog = await upload(page);
  await dialog.locator('#pv-purchase-form').fill('FORM/123');
  await dialog.locator('#pv-paidto-name').fill('Penerima lain');
  await dialog.getByRole('button', { name: 'Kosongkan jatuh tempo' }).click();
  await dialog.locator('#pv-reviewed').check();
  await dialog.getByRole('button', { name: 'Tanda tangani & ajukan', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(f.commands[0].body.invoices).toMatchObject([
    {
      invoiceNumber: 'INV-1',
      vendor: 'Vendor Operasional',
      date: '2026-12-08',
      dueDate: '',
    },
  ]);
});

test('manual form opens directly and scrolls to the empty amount on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await paymentVoucherAPI(page);
  await page.goto(`${root}/pengajuan`);
  await page.getByRole('button', { name: 'Buat pengajuan', exact: true }).click();
  await page.getByRole('button', { name: 'Isi manual', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Konfirmasi Payment Voucher', exact: true });
  await dialog.locator('#pv-reviewed').check();
  await dialog.getByRole('button', { name: 'Tanda tangani & ajukan', exact: true }).click();
  const amount = dialog.getByLabel('Amount Recorded baris 1', { exact: true });
  await expect(amount).toBeFocused();
  await expect(amount).toBeInViewport();
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  const nudges = dialog.locator('[aria-invalid="true"], [data-slot="input-group"]');
  const countNudges = () =>
    nudges.evaluateAll(
      (fields) =>
        fields.filter((field) => getComputedStyle(field).animationName === 'validation-nudge')
          .length,
    );
  await expect.poll(countNudges).toBe(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(countNudges).toBe(0);
  await expect(amount).toBeFocused();
  await expect(dialog.locator('#pv-paidto-name')).toHaveAttribute('aria-invalid', 'true');
  await amount.fill('20000');
  await expect(amount).not.toHaveAttribute('aria-invalid', 'true');
});

test('PV scrolls on both margins and previews dropped attachments', async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 850 });
  await paymentVoucherAPI(page);
  await page.route('**/api/payment-vouchers/attachments', (route) =>
    route.fulfill({ json: { sourceId: 'extra', name: 'email.pdf' } }),
  );
  await page.goto(`${root}/pengajuan`);
  const dialog = await upload(page);
  const scroll = dialog.locator('form > div').first();
  await expect(scroll).toBeVisible();
  for (const x of [65, 1635]) {
    const before = await scroll.evaluate((el) => el.scrollTop);
    await page.mouse.move(x, 425);
    await page.mouse.wheel(0, 240);
    await expect.poll(() => scroll.evaluate((el) => el.scrollTop)).toBeGreaterThan(before);
  }
  const dataTransfer = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['%PDF fake'], 'email.pdf', { type: 'application/pdf' }));
    return transfer;
  });
  await dialog
    .getByRole('button', { name: 'Unggah lampiran tambahan' })
    .dispatchEvent('drop', { dataTransfer });
  await dialog.getByLabel('Lihat email.pdf').click();
  await expect(page.locator('iframe[title="Pratinjau email.pdf"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await dialog.getByLabel('Lepas email.pdf').click();
  await expect(dialog.getByLabel('Lihat email.pdf')).toHaveCount(0);
});

test('draft owner must confirm deletion and cannot print before payment', async ({ page }) => {
  const f = await paymentVoucherAPI(page);
  await page.goto(`${root}/pengajuan`);
  const dialog = await upload(page);
  await dialog.getByRole('button', { name: 'Simpan draft' }).click();
  await expect(dialog).toBeHidden();
  await page.goto(`${root}/pengajuan`);
  const remove = page.getByRole('button', { name: 'Hapus draft', exact: true });
  await checkRowIcon(page, 'Hapus draft');
  await expect(remove).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cetak PV' })).toHaveCount(0);
  await remove.click();
  const confirm = page.getByRole('alertdialog');
  await confirm.getByRole('button', { name: 'Batal' }).click();
  await expect(confirm).toBeHidden();
  await remove.click();
  await confirm.getByRole('button', { name: 'Hapus draft' }).click();
  await expect(remove).toHaveCount(0);
  expect(f.state.vouchers).toHaveLength(0);
});
