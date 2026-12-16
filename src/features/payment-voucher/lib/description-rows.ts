import { sumAmounts } from './currency';
import type { DescriptionLine, DescriptionRows, InvoiceLine, Voucher } from '../types';
import { voucherInvoices } from './voucher-format';

export function padDescriptionRows(rows: DescriptionLine[], section: keyof DescriptionRows) {
  return [
    ...rows,
    ...Array.from({ length: Math.max(0, 5 - rows.length) }, (_, index) => ({
      id: `${section}-blank-${rows.length + index}`,
      description: '',
      amount: null,
    })),
  ];
}
function invoiceRows(invoice: InvoiceLine): DescriptionLine[] {
  return (
    invoice.items?.length
      ? invoice.items
      : [{ description: invoice.description, amount: invoice.subtotal + invoice.tax || null }]
  ).map((item, index) => ({
    id: `ocr-${invoice.id}-${index}`,
    sourceInvoiceId: invoice.id,
    description: item.description,
    amount: item.amount,
  }));
}
export function seedDescriptionRows(invoices: InvoiceLine[]): DescriptionRows {
  return {
    recorded: padDescriptionRows(invoices.flatMap(invoiceRows), 'recorded'),
    paid: padDescriptionRows([], 'paid'),
  };
}
export function voucherDescriptionRows(voucher: Voucher): DescriptionRows {
  const rows = voucher.descriptionRows ?? seedDescriptionRows(voucherInvoices(voucher));
  return {
    recorded: padDescriptionRows(rows.recorded, 'recorded'),
    paid: padDescriptionRows(rows.paid, 'paid'),
  };
}
export const descriptionTotal = (rows: DescriptionRows) =>
  sumAmounts(
    [...rows.recorded, ...rows.paid].map((row) => row.amount ?? 0),
    'USD',
  );

/** Fill only empty recorded rows; existing free text and the Paid section stay intact. */
export function addInvoiceDescriptions(
  rows: DescriptionRows,
  invoices: InvoiceLine[],
  removedId?: string,
): DescriptionRows {
  const recorded = rows.recorded.map((row) =>
    row.sourceInvoiceId === removedId && removedId
      ? { id: row.id, description: '', amount: null }
      : row,
  );
  for (const row of invoices.flatMap(invoiceRows)) {
    const empty = recorded.findIndex((item) => !item.description.trim() && item.amount === null);
    if (empty < 0) recorded.push(row);
    else recorded[empty] = row;
  }
  return { recorded: padDescriptionRows(recorded, 'recorded'), paid: rows.paid };
}
