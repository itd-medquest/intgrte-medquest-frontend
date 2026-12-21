import { api } from '@/services/api-client';

const path = '/payment-vouchers/notifications';
export type ApprovalAlert = { id: string; number: string; role: string };
export const getApprovals = (signal: AbortSignal) =>
  api<{ items: ApprovalAlert[]; publicKey: string | null }>(path, { signal });

export function supportsPush() {
  return (
    window.isSecureContext &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function enablePush(key: string) {
  if (
    Notification.permission !== 'granted' &&
    (await Notification.requestPermission()) !== 'granted'
  ) {
    throw new Error('Izinkan notifikasi Intgrte di pengaturan browser.');
  }
  await navigator.serviceWorker.register('/approval-sw.js');
  const registration = await navigator.serviceWorker.ready;
  const manager = registration.pushManager;
  let subscription = await manager.getSubscription();
  const bytes = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) =>
    c.charCodeAt(0),
  );
  const currentKey = subscription?.options.applicationServerKey;
  if (
    subscription &&
    currentKey &&
    !bytes.every((value, i) => new Uint8Array(currentKey)[i] === value)
  ) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await manager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
  await api(path + '/push', {
    method: 'POST',
    body: JSON.stringify({ subscription: subscription.toJSON() }),
  });
}

export async function disablePush() {
  await api(path + '/push/delete', { method: 'POST' });
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  await subscription?.unsubscribe();
}
