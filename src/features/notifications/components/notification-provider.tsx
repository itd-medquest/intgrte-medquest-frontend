'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useApprovalAlerts } from '../hooks/use-approval-alerts';
import type { Invoice } from '@/features/easyrecap/invoices/types';

export const invoiceKey = (invoice: Invoice) =>
  JSON.stringify(['invoice', invoice.id, invoice.syncStatus, invoice.updatedAt]);

function readKeys(key: string) {
  try {
    const keys: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (Array.isArray(keys) && keys.every((value) => typeof value === 'string'))
      return new Set<string>(keys);
  } catch {
    /* Storage may be blocked. */
  }
  return new Set<string>();
}

function useReadStatus(actorId: string) {
  const key = 'intgrte.notifications.read.' + actorId;
  const [seen, setSeen] = useState(() => readKeys(key));
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === key || event.key === null) setSeen(readKeys(key));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [key]);
  const markRead = useCallback(
    (keys: string[]) => {
      if (!keys.some((id) => !seen.has(id))) return;
      const current = new Set(keys);
      const history = [...new Set([...readKeys(key), ...seen])].filter((id) => !current.has(id));
      const recent = [...history.slice(-500), ...current];
      try {
        localStorage.setItem(key, JSON.stringify(recent));
      } catch {
        /* Retain state for this session. */
      }
      setSeen(new Set(recent));
    },
    [key, seen],
  );
  return useMemo(() => ({ seen, markRead }), [seen, markRead]);
}

type NotificationState = {
  pv: ReturnType<typeof useApprovalAlerts>;
  approvals: boolean;
  read: ReturnType<typeof useReadStatus>;
};
const Notifications = createContext<NotificationState | null>(null);

export function NotificationProvider({
  actorId,
  approvals,
  children,
}: {
  actorId: string;
  approvals: boolean;
  children: ReactNode;
}) {
  const pv = useApprovalAlerts(approvals ? actorId : undefined);
  const read = useReadStatus(actorId);
  return (
    <Notifications.Provider value={{ pv, approvals, read }}>{children}</Notifications.Provider>
  );
}

export function useNotificationState() {
  const state = useContext(Notifications);
  if (!state) throw new Error('NotificationProvider is required.');
  return state;
}
