import { pvMoney, currencyOf, totalsLabel } from './currency';
import type { Person, Voucher, PVState, PVList, Approval } from '../types';
export function voucherTitle(voucher: Voucher) {
  return voucher.purchaseHeader?.formNumber.trim() || 'Payment Voucher';
}

export function isApprovalAssignedTo(approval: Approval, personId: string) {
  return approval.status === 'pending'
    ? (approval.eligibleApprovers?.some((person) => person.personId === personId) ??
        approval.personId === personId)
    : approval.personId === personId;
}
export function approvalPICNames(approval: Approval) {
  return approval.status === 'pending' && approval.eligibleApprovers?.length
    ? approval.eligibleApprovers.map((person) => person.name).join(' / ')
    : approval.name;
}
function voucherRoles(voucher: Voucher) {
  if (voucher.approvalFlow === 'checked-last')
    return ['requester', 'head', 'director', 'checker'] as const;
  return voucher.approvalFlow === 'checked-first' ||
    voucher.approvals.some((step) => step.role === 'checker')
    ? (['requester', 'checker', 'head', 'director'] as const)
    : (['requester', 'head', 'director'] as const);
}
export function canApproveVoucher(voucher: Voucher, person: Person) {
  const roles = voucherRoles(voucher);
  const role = voucher.status;
  const index = roles.findIndex((item) => item === role);
  return (
    index > 0 &&
    role === person.role &&
    person.companyIds.includes(voucher.companyId) &&
    voucher.approvals.some(
      (item) =>
        item.role === role && isApprovalAssignedTo(item, person.id) && item.status === 'pending',
    ) &&
    roles
      .slice(0, index)
      .every((role) =>
        voucher.approvals.some((item) => item.role === role && item.status === 'approved'),
      )
  );
}
export function voucherApprovalPerson(voucher: Voucher, directory: Person[]) {
  return directory.find((person) => canApproveVoucher(voucher, person));
}
export function listApprovalPerson(list: PVList, directory: Person[]) {
  return list.status === 'approval'
    ? list.approvals.flatMap((step) => {
        const person = directory.find(
          (person) =>
            ['director', 'services'].includes(person.role) &&
            person.role === step.role &&
            person.companyIds.includes(list.companyId) &&
            isApprovalAssignedTo(step, person.id),
        );
        return step.status === 'pending' && person ? [person] : [];
      })[0]
    : undefined;
}
export function approvalTasks(state: PVState, directory: Person[]) {
  return [
    ...state.vouchers
      .filter((item) => item.status !== 'draft')
      .flatMap((item) =>
        item.approvals.flatMap((approval) => {
          const person = directory.find(
            (person) =>
              ['checker', 'head', 'director'].includes(person.role) &&
              person.role === approval.role &&
              person.companyIds.includes(item.companyId) &&
              isApprovalAssignedTo(approval, person.id),
          );
          return person
            ? [
                {
                  id: item.id,
                  kind: 'voucher' as const,
                  number: item.number,
                  label: item.vendor,
                  companyId: item.companyId,
                  amountLabel: pvMoney(item.total, currencyOf(item)),
                  createdAt: item.createdAt,
                  approval,
                  pending: canApproveVoucher(item, person),
                },
              ]
            : [];
        }),
      ),
    ...state.lists.flatMap((item) =>
      item.approvals.flatMap((approval) => {
        const person = directory.find(
          (person) =>
            ['director', 'services'].includes(person.role) &&
            person.role === approval.role &&
            person.companyIds.includes(item.companyId) &&
            isApprovalAssignedTo(approval, person.id),
        );
        return person
          ? [
              {
                id: item.id,
                kind: 'list' as const,
                number: item.number,
                label: `${item.voucherIds.length} pengajuan PV`,
                companyId: item.companyId,
                createdAt: item.createdAt,
                amountLabel: totalsLabel(
                  state.vouchers.filter((voucher) => item.voucherIds.includes(voucher.id)),
                ),
                approval,
                pending: item.status === 'approval' && approval.status === 'pending',
              },
            ]
          : [];
      }),
    ),
  ];
}
export const eligibleVouchers = (state: PVState, companyId: string, excludingList?: string) =>
  state.vouchers.filter(
    (voucher) =>
      voucher.companyId === companyId &&
      voucher.status === 'ready' &&
      (!voucher.payment ||
        state.lists.some(
          (list) => list.id === excludingList && list.voucherIds.includes(voucher.id),
        )) &&
      voucherRoles(voucher).every((role) =>
        voucher.approvals.some((item) => item.role === role && item.status === 'approved'),
      ) &&
      !state.lists.some(
        (list) => list.id !== excludingList && list.voucherIds.includes(voucher.id),
      ),
  );
