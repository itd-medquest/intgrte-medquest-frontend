import { api } from '@/services/api-client';
export type DeletionTarget =
  | { kind: 'imports'; batchId: string; version: number; rowId?: string }
  | { kind: 'receipts'; invoiceId: string; mode: 'live' | 'simulation' };
export type DeletionPreview = { numbers: string[]; token: string; batchId?: string };
export type DeletionResult = { deleted: number; empty?: boolean };
function send<T>({ kind, ...target }: DeletionTarget, batch: boolean, confirmation?: string) {
  return api<T>(`/${kind}/failed/delete`, {
    method: 'POST',
    body: JSON.stringify({ ...target, ...(kind === 'receipts' ? { batch } : {}), confirmation }),
  });
}
export const previewDeletion = (target: DeletionTarget, batch: boolean) =>
  send<DeletionPreview>(target, batch);
export const confirmDeletion = (target: DeletionTarget, batch: boolean, token: string) =>
  send<DeletionResult>(target, batch, token);
