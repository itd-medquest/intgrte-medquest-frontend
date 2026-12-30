import type { Voucher } from '../types';
import type { PurchaseReview, PurchaseLine, PurchaseMaster } from '../purchase-types';
import { voucherDescriptionRows } from './description-rows';
import { voucherInvoices } from './voucher-format';
import { currencyOf, roundAmount, sumAmounts, validAmount } from './currency';

export function purchaseReviewTotal(voucher: Voucher, review: PurchaseReview) {
  return sumAmounts(
    review.lines.map((line) => line.amount ?? 0),
    currencyOf(voucher),
  );
}

export function purchaseReviewKey(review: PurchaseReview) {
  return JSON.stringify({
    destination: review.destination ?? 'purchase',
    automatic: !!review.automatic,
    payableId: review.payableId,
    bankId: review.bankId,
    payee: review.payee,
    dueDate: review.dueDate,
    formNumber: review.automatic ? '' : review.formNumber.trim(),
    vendorId: review.vendorId,
    invoiceNumber: review.invoiceNumber.trim(),
    date: review.date,
    paymentTerm: review.paymentTerm.trim(),
    description: review.description.trim(),
    rate: review.rate ?? null,
    lines: review.lines.map((line) => ({
      rowId: line.rowId,
      kind: line.kind,
      masterId: line.masterId,
      description: line.description?.trim() ?? '',
      amount: line.amount ?? 0,
      quantity: line.kind === 'item' ? line.quantity : 0,
      unitPrice: line.kind === 'item' ? line.unitPrice : 0,
      unitName: line.kind === 'item' ? line.unitName : '',
      discount: line.kind === 'item' ? line.discount : 0,
    })),
  });
}

export type PurchaseReviewIssue = {
  field: keyof PurchaseReview | keyof PurchaseLine;
  rowId?: string;
  message: string;
};

export function purchaseReviewIssues(
  voucher: Voucher,
  review: PurchaseReview,
  masters: Record<string, PurchaseMaster>,
): PurchaseReviewIssue[] {
  const issues: PurchaseReviewIssue[] = [];
  const expense = review.destination === 'expense';
  const payment = review.destination === 'payment';
  if (payment && !review.bankId) issues.push({ field: 'bankId', message: 'Pilih akun kas/bank.' });
  if (payment && !review.payee?.trim())
    issues.push({ field: 'payee', message: 'Isi penerima pembayaran.' });
  if (expense && !review.payableId)
    issues.push({ field: 'payableId', message: 'Pilih akun Hutang Beban.' });
  if (expense && !review.dueDate)
    issues.push({ field: 'dueDate', message: 'Isi jatuh tempo beban.' });
  if (!review.automatic && !review.formNumber.trim())
    issues.push({
      field: 'formNumber',
      message: payment
        ? 'Isi No. Pembayaran.'
        : expense
          ? 'Isi No. Beban.'
          : 'Isi No. Form Faktur Pembelian.',
    });
  if (!payment && !expense && !review.vendorId.trim())
    issues.push({ field: 'vendorId', message: 'Pilih pemasok dari Accurate.' });
  if (!payment && !expense && !review.invoiceNumber.trim())
    issues.push({ field: 'invoiceNumber', message: 'Isi No. Faktur pemasok.' });
  const date = new Date(review.date);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(review.date) ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== review.date
  )
    issues.push({ field: 'date', message: 'Isi tanggal invoice yang valid.' });
  if (!payment && !expense && !review.paymentTerm.trim())
    issues.push({ field: 'paymentTerm', message: 'Pilih syarat pembayaran dari Accurate.' });
  if (
    currencyOf(voucher) !== 'IDR' &&
    (!review.rate || !Number.isFinite(review.rate) || review.rate <= 0 || review.rate > 1000000000)
  )
    issues.push({ field: 'rate', message: 'Isi kurs transaksi lebih dari 0.' });
  for (const [index, line] of review.lines.entries()) {
    const row = {
      id: line.rowId,
      description: line.description?.trim() || `baris ${index + 1}`,
      amount: line.amount,
    };
    if (!line.description?.trim()) {
      issues.push({
        field: 'description',
        rowId: row.id,
        message: `Isi deskripsi untuk ${row.description}.`,
      });
    }
    if (line.amount === undefined || !validAmount(line.amount, currencyOf(voucher)))
      issues.push({
        field: 'amount',
        rowId: row.id,
        message: `Periksa nominal untuk ${row.description}.`,
      });
    if (!line.masterId.trim())
      issues.push({
        field: 'masterId',
        rowId: row.id,
        message: `Pilih ${line.kind === 'item' ? 'barang/jasa' : 'akun biaya'} Accurate untuk ${row.description}.`,
      });
    if (line.kind !== 'item') continue;
    const quantityValid =
      Number.isFinite(line.quantity) && line.quantity > 0 && line.quantity <= 1000000000;
    if (!quantityValid)
      issues.push({
        field: 'quantity',
        rowId: row.id,
        message: `Isi kuantitas lebih dari 0 untuk ${row.description}.`,
      });
    if (!line.unitName && line.masterId && masters[row.id]?.itemType !== 'SERVICE')
      issues.push({
        field: 'unitName',
        rowId: row.id,
        message: `Pilih satuan untuk ${row.description}.`,
      });
    const priceValid =
      Number.isFinite(line.unitPrice) && line.unitPrice >= 0 && line.unitPrice <= 2147483647;
    const discountValid =
      Number.isFinite(line.discount) && line.discount >= 0 && line.discount <= 2147483647;
    if (!priceValid)
      issues.push({
        field: 'unitPrice',
        rowId: row.id,
        message: `Isi harga yang valid untuk ${row.description}.`,
      });
    if (!discountValid)
      issues.push({
        field: 'discount',
        rowId: row.id,
        message: `Isi diskon yang valid untuk ${row.description}.`,
      });
    if (
      quantityValid &&
      priceValid &&
      discountValid &&
      roundAmount(line.quantity * line.unitPrice - line.discount, currencyOf(voucher)) !==
        row.amount
    )
      issues.push({
        field: 'unitPrice',
        rowId: row.id,
        message: `Periksa perhitungan nominal untuk ${row.description}.`,
      });
  }
  if (!payment && !expense && !review.lines.some((line) => line.kind === 'item'))
    issues.push({ field: 'lines', message: 'Tambahkan minimal satu barang/jasa Accurate.' });
  const total = purchaseReviewTotal(voucher, review);
  if (!validAmount(total, currencyOf(voucher)) || total <= 0)
    issues.push({
      field: 'lines',
      message: payment
        ? 'Total pembayaran harus positif dan dalam batas nominal PV.'
        : expense
          ? 'Total beban harus lebih dari 0 dan dalam batas nominal PV.'
          : 'Total Faktur Pembelian harus lebih dari 0 dan dalam batas nominal PV.',
    });
  return issues;
}

export function purchaseRows(voucher: Voucher) {
  const rows = voucherDescriptionRows(voucher);
  return [...rows.recorded, ...rows.paid].filter((row) => row.amount !== null && row.amount !== 0);
}
export function purchaseDescription(companyName: string, products: string[], vendor: string) {
  const code = /narwastu/i.test(companyName)
    ? 'NIS'
    : /mylab/i.test(companyName)
      ? 'MPI'
      : companyName
          .replace(/^(PT|CV)\.?\s*/i, '')
          .split(/\s+/)
          .map((word) => word[0])
          .join('')
          .slice(0, 5)
          .toUpperCase();
  return `${code} - Pembelian ${[...new Set(products)].join(', ')} - ${vendor}`.slice(0, 1000);
}
export function seedPurchaseReview(voucher: Voucher, companyName: string): PurchaseReview {
  const rows = purchaseRows(voucher);
  if (voucher.purchaseReview) {
    const { vendorId, rate, formNumber, invoiceNumber, date, paymentTerm, description, lines } =
      voucher.purchaseReview;
    return {
      destination: voucher.purchaseReview.destination,
      automatic: voucher.purchaseReview.automatic,
      payableId: voucher.purchaseReview.payableId,
      bankId: voucher.purchaseReview.bankId,
      payee: voucher.purchaseReview.payee,
      dueDate: voucher.purchaseReview.dueDate,
      vendorId,
      rate,
      formNumber,
      invoiceNumber,
      date,
      paymentTerm,
      description,
      lines: lines.map((line) => ({
        ...line,
        description:
          line.description ?? rows.find((row) => row.id === line.rowId)?.description ?? '',
        amount: line.amount ?? rows.find((row) => row.id === line.rowId)?.amount ?? 0,
      })),
    };
  }
  const header = voucher.purchaseHeader;
  return {
    vendorId: '',
    formNumber: header?.formNumber ?? '',
    invoiceNumber: header?.invoiceNumber || voucher.invoiceNumber,
    date: voucherInvoices(voucher)[0]?.date || voucher.date || header?.date || '',
    paymentTerm: header?.paymentTerm || 'C.O.D',
    description:
      header?.description ||
      purchaseDescription(
        companyName,
        rows
          .filter((row) => !/\b(PPN|VAT|PPh|tax|pajak)\b/i.test(row.description))
          .map((row) => row.description),
        voucher.vendor,
      ),
    lines: rows.map((row) => {
      const invoice = voucherInvoices(voucher).find((item) => item.id === row.sourceInvoiceId);
      const item = invoice?.items?.find((_, index) => row.id === `ocr-${invoice.id}-${index}`);
      return {
        rowId: row.id,
        description: row.description,
        amount: row.amount ?? 0,
        kind:
          /\b(PPN|VAT|PPh|tax|pajak)\b/i.test(row.description) || (row.amount ?? 0) < 0
            ? 'expense'
            : 'item',
        masterId: '',
        quantity: item?.quantity ?? 0,
        unitPrice: item?.unitPrice ?? Math.max(0, row.amount ?? 0),
        unitName: item?.unitName ?? '',
        discount: item?.discount ?? 0,
      };
    }),
  };
}
