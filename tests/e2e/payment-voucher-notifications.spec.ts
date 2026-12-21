import { test, expect } from '@playwright/test';
import { paymentVoucherAPI } from '../helpers/payment-voucher-api';

test('approval bell shows actionable tasks, opens Approval and clears resolved items', async ({
  page,
}) => {
  await paymentVoucherAPI(page);
  await page.addInitScript(() => {
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      sessionStorage.setItem('tones', String(Number(sessionStorage.getItem('tones')) + 1));
      start.call(this, when);
    };
  });
  const items = [{ id: 'task:1:head', number: 'PV/TEST/2026/001', role: 'Head Departemen' }];
  await page.route('**/api/payment-vouchers/notifications', (route) =>
    route.fulfill({ json: { items, publicKey: null } }),
  );
  await page.goto('/easyrecap/payment-voucher/pengajuan');
  await expect(page.getByText('1 tugas persetujuan PV menunggu Anda')).toBeVisible();
  await page.getByRole('button', { name: 'Buka Approval' }).click();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('tones'))).toBe('2');
  await expect(page).toHaveURL(/payment-voucher\/approval/);
  await page.getByRole('button', { name: /Notifikasi, 1 tugas approval/ }).click();
  await expect(page.getByRole('menuitem', { name: /PV\/TEST/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Notifikasi', exact: true })).toBeVisible();
  items[0].id = 'task:2:head';
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByRole('button', { name: /Notifikasi, 1 tugas approval/ })).toBeVisible();
  items.length = 0;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByRole('button', { name: /Notifikasi, 1 tugas approval/ })).toHaveCount(0);
});

test('Web Push is opt-in, registers the worker and can be disabled', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  await paymentVoucherAPI(page);
  await page.route('**/api/settings**', (route) =>
    route.fulfill({ json: { connections: [], accurate: { mode: 'simulation' } } }),
  );
  const writes: string[] = [];
  await page.addInitScript(() => {
    PushManager.prototype.getSubscription = async () => null;
    Object.defineProperty(PushManager.prototype, 'subscribe', {
      value: async () => ({
        toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/test' }),
      }),
    });
  });
  await page.route('**/api/payment-vouchers/notifications', (route) =>
    route.fulfill({ json: { items: [], publicKey: 'BA' } }),
  );
  await page.route('**/api/payment-vouchers/notifications/push**', (route) => {
    writes.push(route.request().method() + (route.request().url().endsWith('/delete') ? ' delete' : ''));
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto('/easyrecap/payment-voucher/approval');
  const bell = page.getByRole('button', { name: /^Notifikasi/ });
  await bell.click();
  expect(writes).toEqual([]);
  await page.getByRole('menuitem', { name: /^Aktifkan notifikasi perangkat/ }).click();
  await expect(page.getByText(/Notifikasi perangkat aktif,/)).toBeVisible();
  expect(writes).toEqual(['POST']);
  await bell.click();
  await expect(page.getByRole('menuitem', { name: /Nonaktifkan notifikasi/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await page.getByRole('tab', { name: 'Notifikasi' }).click();
  await expect(page.getByText('Perusahaan yang diatur')).toHaveCount(0);
  await page.getByRole('button', { name: 'Nonaktifkan notifikasi perangkat' }).click();
  await expect.poll(() => writes).toEqual(['POST', 'POST delete']);
});

test('a closed Intgrte tab can receive a simulated browser push', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  await paymentVoucherAPI(page);
  await page.goto('/easyrecap/payment-voucher/approval');
  const origin = new URL(page.url()).origin;
  const observer = await context.newPage();
  const client = await context.newCDPSession(observer);
  let registrationId = '';
  client.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
    for (const entry of registrations)
      if (entry.scopeURL === origin + '/') registrationId = entry.registrationId;
  });
  await client.send('ServiceWorker.enable');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/approval-sw.js');
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => registrationId).not.toBe('');
  await client.send('ServiceWorker.deliverPushMessage', {
    origin,
    registrationId,
    data: JSON.stringify({ count: 1 }),
  });
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready;
        return (await registration.getNotifications()).map((n) => n.body);
      }),
    )
    .toContain('1 tugas persetujuan baru menunggu Anda.');
  await page.close();
  await client.send('ServiceWorker.deliverPushMessage', {
    origin,
    registrationId,
    data: JSON.stringify({ count: 2 }),
  });
  await expect
    .poll(async () =>
      context.serviceWorkers()[0]?.evaluate(async () => {
        const scope = globalThis;
        if (
          !('registration' in scope) ||
          !(scope.registration instanceof ServiceWorkerRegistration)
        )
          return [];
        return (await scope.registration.getNotifications()).map((n) => n.body);
      }),
    )
    .toContain('2 tugas persetujuan baru menunggu Anda.');
});

test('approval-only users have a bell without fetching invoice notifications', async ({ page }) => {
  await paymentVoucherAPI(page);
  let invoiceReads = 0;
  await page.route('**/api/me', (route) =>
    route.fulfill({
      json: {
        id: 'routing-user',
        name: 'PIC',
        role: 'viewer',
        active: true,
        access: [{ workspace: 'recap', menus: ['pvApprovals'] }],
      },
    }),
  );
  await page.route('**/api/invoices?*', (route) => {
    invoiceReads++;
    return route.abort();
  });
  await page.goto('/easyrecap/payment-voucher/approval');
  await page.getByRole('button', { name: /^Notifikasi/ }).click();
  await expect(page.getByRole('menu', { name: 'Notifikasi approval' })).toBeVisible();
  await expect(page.getByText('Aktivitas invoice')).toHaveCount(0);
  expect(invoiceReads).toBe(0);
});
