import { currencyOf, sumAmounts, currencyLabels, type Currency } from './currency';
import type { FinanceFields, InvoiceLine, Voucher } from '../types';

export const emptyFinance = (): FinanceFields => ({
  accounts: [],
  recordedNumber: '',
  outgoingNumber: '',
  entryRecorded: '',
  entryPaid: '',
  receivedBy: '',
});
export function voucherInvoices(voucher: Voucher): InvoiceLine[] {
  return (
    voucher.invoices ?? [
      {
        id: `${voucher.id}-invoice`,
        currency: currencyOf(voucher),
        vendor: voucher.vendor,
        invoiceNumber: voucher.invoiceNumber,
        date: voucher.date,
        dueDate: voucher.dueDate,
        description: voucher.description,
        subtotal: voucher.subtotal,
        tax: voucher.tax,
        fileName: voucher.fileName,
        sourceKind: voucher.sourceKind,
      },
    ]
  );
}
export const invoiceAmount = (line: InvoiceLine) =>
  sumAmounts([line.subtotal, line.tax], currencyOf(line));
export function invoiceTotals(lines: InvoiceLine[]) {
  const subtotal = sumAmounts(
    lines.map((line) => line.subtotal),
    lines[0] ? currencyOf(lines[0]) : 'IDR',
  );
  const tax = sumAmounts(
    lines.map((line) => line.tax),
    lines[0] ? currencyOf(lines[0]) : 'IDR',
  );
  return {
    subtotal,
    tax,
    total: sumAmounts([subtotal, tax], lines[0] ? currencyOf(lines[0]) : 'IDR'),
  };
}
export function paidDateLabel(at?: string) {
  if (!at) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).formatToParts(new Date(at));
  return ['day', 'month', 'year']
    .map((type) => parts.find((part) => part.type === type)?.value ?? '')
    .join(' ');
}
export function rupiahWords(value: number): string {
  if (!Number.isSafeInteger(value) || value < 0) return '';
  const words = [
    '',
    'satu',
    'dua',
    'tiga',
    'empat',
    'lima',
    'enam',
    'tujuh',
    'delapan',
    'sembilan',
    'sepuluh',
    'sebelas',
  ];
  const spell = (number: number): string => {
    if (number < 12) return words[number];
    if (number < 20) return `${spell(number - 10)} belas`;
    if (number < 100) return `${spell(Math.floor(number / 10))} puluh ${spell(number % 10)}`.trim();
    if (number < 200) return `seratus ${spell(number - 100)}`.trim();
    if (number < 1000)
      return `${spell(Math.floor(number / 100))} ratus ${spell(number % 100)}`.trim();
    if (number < 2000) return `seribu ${spell(number - 1000)}`.trim();
    for (const [unit, label] of [
      [1e12, 'triliun'],
      [1e9, 'miliar'],
      [1e6, 'juta'],
      [1000, 'ribu'],
    ] as const)
      if (number >= unit)
        return `${spell(Math.floor(number / unit))} ${label} ${spell(number % unit)}`.trim();
    return '';
  };
  const result = `${value === 0 ? 'nol' : spell(value)} rupiah`;
  return result.charAt(0).toUpperCase() + result.slice(1);
}

export function currencyWords(value: number, currency: Currency) {
  if (currency === 'IDR') return rupiahWords(value);
  const whole = Math.floor(value);
  const cents = Math.round((value - whole) * 100);
  return (
    rupiahWords(whole).replace(
      /rupiah$/,
      currency === 'CNY' ? 'yuan' : currencyLabels[currency].toLowerCase(),
    ) +
    (cents
      ? ' dan ' +
        rupiahWords(cents)
          .replace(/ rupiah$/, '')
          .toLowerCase() +
        (currency === 'CNY' ? ' fen' : ' sen')
      : '')
  );
}
