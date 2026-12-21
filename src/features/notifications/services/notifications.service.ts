import { api } from '@/services/api-client';
import type { NotificationPage } from '../types';

// Reuse saved invoice statuses; no synthetic messages or unread counts.
export function getNotifications(
  page: number,
  pageSize: number,
  signal?: AbortSignal,
  search = '',
  status = '',
) {
  const query = new URLSearchParams({
    days: '366',
    page: String(page),
    pageSize: String(pageSize),
  });
  if (search) query.set('search', search);
  if (status) query.set('status', status);
  return api<NotificationPage>(`/invoices?${query}`, { signal });
}
