import { currencies, validAmount, type Currency } from '../lib/currency';
import { api } from '@/services/api-client';
import type { InvoiceLine, Voucher } from '../types';

type ReadInvoice = { currency?: Currency } & Pick<
  InvoiceLine,
  'vendor' | 'invoiceNumber' | 'date' | 'dueDate' | 'description' | 'subtotal' | 'tax'
> & {
    paymentAccounts?: InvoiceLine['paymentAccounts'];
    items?: InvoiceLine['items'];
    paidTo: NonNullable<Voucher['paidTo']>;
    reading: NonNullable<InvoiceLine['reading']>;
  };
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function invoice(value: unknown): value is ReadInvoice {
  if (!record(value) || !record(value.paidTo) || !record(value.reading)) return false;
  const payee = value.paidTo;
  const currency = currencies.find((currency) => currency === value.currency) ?? 'IDR';
  return (
    (value.currency === undefined || currencies.some((currency) => currency === value.currency)) &&
    (value.items === undefined ||
      (Array.isArray(value.items) &&
        value.items.length <= 100 &&
        value.items.every(
          (item) =>
            record(item) &&
            typeof item.description === 'string' &&
            item.description.length <= 1000 &&
            typeof item.amount === 'number' &&
            validAmount(item.amount, currency) &&
            ['quantity', 'unitPrice', 'discount'].every(
              (key) =>
                item[key] === undefined ||
                (typeof item[key] === 'number' &&
                  Number.isFinite(item[key]) &&
                  item[key] >= 0 &&
                  item[key] <= 2147483647),
            ) &&
            (item.unitName === undefined ||
              (typeof item.unitName === 'string' && item.unitName.length <= 100)) &&
            Math.abs(item.amount) <= 2147483647,
        ))) &&
    (value.paymentAccounts === undefined ||
      (Array.isArray(value.paymentAccounts) &&
        value.paymentAccounts.length <= 20 &&
        value.paymentAccounts.every(
          (account) =>
            record(account) &&
            ['name', 'bank', 'accountNumber'].every((key) => typeof account[key] === 'string'),
        ))) &&
    ['vendor', 'invoiceNumber', 'date', 'dueDate', 'description'].every(
      (key) => typeof value[key] === 'string',
    ) &&
    ['name', 'bank', 'accountNumber'].every((key) => typeof payee[key] === 'string') &&
    typeof value.subtotal === 'number' &&
    validAmount(value.subtotal, currency) &&
    value.subtotal >= 0 &&
    typeof value.tax === 'number' &&
    validAmount(value.tax, currency) &&
    value.tax >= 0 &&
    ['text', 'ocr'].includes(String(value.reading.method)) &&
    (value.reading.confidence === undefined || typeof value.reading.confidence === 'number') &&
    Array.isArray(value.reading.warnings) &&
    value.reading.warnings.every((warning) => typeof warning === 'string')
  );
}
export async function readInvoice(
  file: File,
  signal: AbortSignal,
  companyId: string,
): Promise<(ReadInvoice & { sourceId: string })[]> {
  const data = new FormData();
  data.append('file', file);
  data.append('companyId', companyId);
  const result = await api<unknown>('/payment-vouchers/read-invoice', {
    method: 'POST',
    body: data,
    signal,
  });
  if (
    !record(result) ||
    typeof result.sourceId !== 'string' ||
    !Array.isArray(result.invoices) ||
    !result.invoices.length ||
    !result.invoices.every(invoice)
  )
    throw new Error('Hasil pembacaan invoice tidak valid. Coba kembali atau lengkapi manual.');
  return result.invoices.map((invoice) => ({ ...invoice, sourceId: String(result.sourceId) }));
}
