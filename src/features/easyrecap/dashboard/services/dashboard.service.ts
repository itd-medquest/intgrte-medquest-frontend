import { api } from '@/services/api-client';
import type { Dashboard } from '../types';

export function getDashboard(query: string, signal?: AbortSignal) {
  return api<Dashboard>(`/dashboard?${query}`, { signal });
}

export type VoucherCounts = {
  requests?: number;
  requestStatus?: { draft: number; waiting: number; ready: number; returned: number };
  lists?: number;
  listStatus?: { draft: number; processing: number; done: number; returned: number };
  payments?: number;
  paymentStatus?: { done: number };
};
export const getVoucherCounts = (signal: AbortSignal) =>
  api<VoucherCounts>('/dashboard/payment-vouchers', { signal });
