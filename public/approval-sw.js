const approvalPath = '/easyrecap/payment-voucher/approval';

self.addEventListener('push', (event) => {
  const count = event.data?.json().count || 1;
  event.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const focused = tabs.find((tab) => tab.focused && tab.visibilityState === 'visible');
      // Keep the system sound unless the active tab can play its own chime.
      const played =
        focused &&
        (await new Promise((resolve) => {
          const channel = new MessageChannel();
          const timer = setTimeout(() => resolve(false), 300);
          channel.port1.onmessage = (event) => {
            clearTimeout(timer);
            resolve(event.data === true);
            channel.port1.close();
          };
          focused.postMessage({ type: 'approval-push' }, [channel.port2]);
        }));
      await self.registration.showNotification('Intgrte · Payment Voucher', {
        body: count + ' tugas persetujuan baru menunggu Anda.',
        icon: '/branding/intgrte-logogram.png',
        tag: 'intgrte-approval',
        renotify: true,
        silent: Boolean(played),
      });
      for (const tab of tabs) if (tab !== focused) tab.postMessage({ type: 'approval-push' });
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const existing = tabs.find((tab) => new URL(tab.url).pathname === approvalPath);
      if (existing) return existing.focus();
      return self.clients.openWindow(approvalPath);
    })(),
  );
});
