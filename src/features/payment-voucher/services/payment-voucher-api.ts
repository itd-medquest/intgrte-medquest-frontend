import { pvApprovalsChanged } from '../lib/assignments';
import { api, apiBlob } from '@/services/api-client';
import type {
  PurchaseHeader,
  PurchaseReview,
  PurchaseMaster,
  PurchaseMasterKind,
} from '../purchase-types';
import type {
  Assignment,
  PVCompany,
  PVSnapshot,
  InvoiceLine,
  Signature,
  FinanceFields,
  BusinessRole,
  DescriptionRows,
  ApprovalTitles,
} from '../types';
export const loadPV = (signal?: AbortSignal) =>
  api<PVSnapshot>('/payment-vouchers/state', { signal });
export type SavePV = {
  purchaseHeader?: PurchaseHeader;
  commandId: string;
  companyId: string;
  department: string;
  attachmentIds?: string[];
  invoices: InvoiceLine[];
  paymentType: 'bank' | 'cash';
  paidTo: { name: string; bank: string; accountNumber: string };
  jobTitle?: string;
  approvalJobTitles?: ApprovalTitles;
  submit: boolean;
  reviewed: boolean;
  signature: Signature;
  expectedVersion?: number;
  finance?: FinanceFields;
  descriptionRows?: DescriptionRows;
};
function notifyApprovers(result: { id: string }) {
  window.dispatchEvent(new Event(pvApprovalsChanged));
  return result;
}
export const savePV = (input: SavePV, id?: string) =>
  api<{ id: string }>(`/payment-vouchers/vouchers${id ? `/${encodeURIComponent(id)}` : ''}`, {
    method: 'POST',
    body: JSON.stringify(input),
  }).then((result) => (input.submit ? notifyApprovers(result) : result));
export const deletePVDraft = (id: string, version: number, commandId: string) =>
  api<{ id: string }>(`/payment-vouchers/vouchers/${encodeURIComponent(id)}/delete`, {
    method: 'POST',
    body: JSON.stringify({ version, commandId }),
  });
export const decidePV = (
  kind: 'voucher' | 'list',
  id: string,
  input: {
    commandId: string;
    version: number;
    role: BusinessRole;
    signature: Signature;
    jobTitle?: string;
    reviewed?: boolean;
    purchaseRevision?: number;
    returned: boolean;
    reason: string;
  },
) =>
  api<{ id: string }>(
    `/payment-vouchers/${kind === 'voucher' ? 'vouchers' : 'lists'}/${encodeURIComponent(id)}/decision`,
    { method: 'POST', body: JSON.stringify(input) },
  ).then(notifyApprovers);
export const savePVList = (input: {
  commandId: string;
  companyId: string;
  voucherIds: string[];
  fundingBanks?: Record<string, 'BCA' | 'BNI'>;
  signature: Signature;
  notes: string;
  previousId?: string;
  expectedVersion?: number;
  financeFields?: Record<string, FinanceFields>;
}) =>
  api<{ id: string }>('/payment-vouchers/lists', {
    method: 'POST',
    body: JSON.stringify(input),
  }).then(notifyApprovers);
export const completePV = (
  id: string,
  input: { commandId: string; version: number; confirmed: true; proofId?: string; notes: string },
) =>
  api<{ id: string }>(`/payment-vouchers/lists/${encodeURIComponent(id)}/complete`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
export async function uploadPaymentProof(file: File, companyId: string) {
  const data = new FormData();
  data.append('companyId', companyId);
  data.append('file', file);
  return api<{ sourceId: string; name: string }>('/payment-vouchers/payment-proof', {
    method: 'POST',
    body: data,
  });
}
export const sourceBlob = (id: string) =>
  apiBlob(`/payment-vouchers/files/${encodeURIComponent(id)}`);

export const searchPurchaseMasters = (
  companyId: string,
  kind: PurchaseMasterKind,
  search: string,
  page = 1,
  payable: boolean | 'bank' = false,
) =>
  api<{ items: PurchaseMaster[]; databaseId: string }>(
    `/payment-vouchers/purchase-masters?${new URLSearchParams({ companyId, kind, search, page: String(page), ...(payable ? { payable: payable === 'bank' ? 'bank' : 'true' } : {}) })}`,
  );
export const purchaseMasterDetail = (
  companyId: string,
  kind: PurchaseMasterKind,
  masterId: string,
) =>
  api<{ items: PurchaseMaster[]; databaseId: string }>(
    `/payment-vouchers/purchase-masters?${new URLSearchParams({ companyId, kind, masterId })}`,
  );
export const savePurchaseReview = (
  id: string,
  input: { commandId: string; version: number; expectedRevision: number; review: PurchaseReview },
) =>
  api<{ id: string }>(`/payment-vouchers/vouchers/${encodeURIComponent(id)}/purchase`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
export const retryPurchase = (id: string, input: { commandId: string; version: number }) =>
  api<{ id: string }>(`/payment-vouchers/vouchers/${encodeURIComponent(id)}/purchase/retry`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
export type ApprovalProof =
  | { valid: false; reason: 'not_found' | 'no_longer_valid' | 'wrong_document' }
  | {
      valid: true;
      name: string;
      role: BusinessRole;
      documentNumber: string;
      version: number;
      approvedAt: string;
      employeeCode: string | null;
      documentKind: 'voucher' | 'list';
      timeZone: string;
      vouchers: {
        referenceNumber: string | null;
        documentNumber: string;
        submittedAt: string | null;
      }[];
    };
export const verification = (token: string, voucherId?: string, signal?: AbortSignal) =>
  api<ApprovalProof>(
    `/payment-voucher-verifications/${encodeURIComponent(token)}${voucherId ? `?pv=${encodeURIComponent(voucherId)}` : ''}`,
    { signal },
  );
export async function downloadProof(id: string, name: string) {
  const blob = await sourceBlob(id);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const assignmentContext = (id: string) =>
  api<{ companies: PVCompany[]; assignment: Assignment & { version: number } }>(
    `/payment-vouchers/assignments/${encodeURIComponent(id)}`,
  );
export const savePVAssignment = (
  id: string,
  input: Pick<Assignment, 'menus' | 'scopes'> & { version: number },
) =>
  api<{ ok: boolean }>(`/payment-vouchers/assignments/${encodeURIComponent(id)}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const updateApprovalTitle = (
  kind: 'voucher' | 'list',
  id: string,
  input: { commandId: string; version: number; role: BusinessRole; jobTitle: string },
) =>
  api<{ id: string }>(
    `/payment-vouchers/${kind === 'voucher' ? 'vouchers' : 'lists'}/${encodeURIComponent(id)}/approval-title`,
    { method: 'POST', body: JSON.stringify(input) },
  );

export const previewPVNumber = (
  companyId: string,
  destination: import('../purchase-types').Destination,
) =>
  api<{ latest?: string; estimate?: string }>(
    `/payment-vouchers/purchase-masters?${new URLSearchParams({ companyId, kind: destination + '-number' })}`,
  );

export function uploadPVDocument(
  file: File,
  companyId: string,
  signal: AbortSignal,
  purpose: 'manual' | 'attachment',
) {
  const data = new FormData();
  data.append('file', file);
  data.append('companyId', companyId);
  if (purpose === 'manual') data.append('manual', 'true');
  return api<{ sourceId: string; name: string }>(
    purpose === 'manual' ? '/payment-vouchers/read-invoice' : '/payment-vouchers/attachments',
    { method: 'POST', body: data, signal },
  );
}
