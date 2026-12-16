import type { InvoiceLine } from '../types';

export function paymentAccounts(invoices: InvoiceLine[]) {
  const unique = new Map<string, NonNullable<InvoiceLine['paymentAccounts']>[number]>();
  for (const invoice of invoices) {
    for (const account of invoice.paymentAccounts ?? []) {
      const key = `${account.bank.trim().toUpperCase()}:${account.accountNumber.replace(/\D/g, '')}`;
      if (account.accountNumber && !unique.has(key)) unique.set(key, account);
    }
  }
  return [...unique.values()];
}
