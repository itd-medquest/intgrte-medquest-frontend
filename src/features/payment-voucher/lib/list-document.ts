import type { PVList, Voucher } from '../types';
import { currencyOf, sumAmounts } from './currency';

export const fundingBanks = ['BCA', 'BNI'] as const;
export type FundingBank = (typeof fundingBanks)[number];
export function paymentGroups(
  vouchers: Voucher[],
  list: Pick<PVList, 'fundingBanks'>,
  bank: FundingBank | 'unassigned',
) {
  const groups = new Map<string, Voucher[]>();
  for (const voucher of vouchers) {
    const funding = list.fundingBanks?.[voucher.id];
    if (bank === 'unassigned' ? funding !== undefined : funding !== bank) continue;
    const recipient = voucher.paidTo;
    // Currency and bank details are part of payment identity; no cross-currency totals.
    const key = JSON.stringify([
      currencyOf(voucher),
      recipient?.name || voucher.vendor,
      recipient?.bank ?? '',
      recipient?.accountNumber ?? '',
    ]);
    groups.set(key, [...(groups.get(key) ?? []), voucher]);
  }
  return [...groups.values()].map((rows) => ({
    rows,
    total: sumAmounts(
      rows.map((row) => row.total),
      currencyOf(rows[0]),
    ),
    currency: currencyOf(rows[0]),
  }));
}
export const pvApprovalDate = (voucher: Voucher) =>
  voucher.approvals.find(
    (approval) => approval.role === 'director' && approval.status === 'approved',
  )?.at;
