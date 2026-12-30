import type { InvoiceLine, DescriptionRows, Voucher, Signature } from '../types';
import { descriptionTotal } from './description-rows';
import { paymentAccounts } from './payment-accounts';

export function* submissionErrors(
  invoices: InvoiceLine[],
  rows: DescriptionRows,
  paidTo: NonNullable<Voucher['paidTo']>,
  paymentType: 'bank' | 'cash',
  signature: Signature,
) {
  const lines = [...rows.recorded, ...rows.paid];
  for (const row of lines) {
    if (row.amount && !row.description.trim())
      yield { id: 'pv-description-' + row.id, message: 'Isi deskripsi untuk nominal ini.' };
  }
  if (descriptionTotal(rows) <= 0)
    yield {
      id: 'pv-amount-' + (lines.find((row) => row.description.trim()) ?? lines[0])?.id,
      message: 'Isi nominal agar total PV lebih dari nol.',
    };
  if (!paidTo.name.trim())
    yield { id: 'pv-paidto-name', message: 'Isi nama penerima pada Paid to.' };
  if (paymentType === 'bank' && paymentAccounts(invoices).length > 1) {
    if (!paidTo.bank.trim()) yield { id: 'pv-paidto-bank', message: 'Isi nama bank penerima.' };
    if (!paidTo.accountNumber.trim())
      yield { id: 'pv-paidto-accountNumber', message: 'Isi nomor rekening penerima.' };
  }
  for (const [index, line] of invoices.entries()) {
    const field = (key: string, message: string) => ({
      id: 'pv-' + line.id + '-' + key,
      message: 'Dokumen ' + (index + 1) + ' · ' + message,
    });
    if (!line.manualEntry && !line.sourceId) yield field('file', 'Unggah ulang file sumber.');
    if (!line.invoiceNumber.trim())
      yield field('number', 'Isi nomor referensi atau No. Faktur / No. Form.');
    else if (
      line.invoiceNumber.trim().toLowerCase() !== invoices[0].invoiceNumber.trim().toLowerCase()
    )
      yield field(
        'number',
        'Gunakan satu nomor per PV atau unggah dokumen pendukung sebagai lampiran.',
      );
    if (!line.vendor.trim()) yield field('vendor', 'Isi nama vendor atau penerima.');
    for (const key of ['date', 'dueDate'] as const) {
      if (key === 'dueDate' && !line.dueDate) continue;
      const date = new Date(line[key]);
      if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== line[key])
        yield field(key, key === 'date' ? 'Isi tanggal dokumen.' : 'Isi tanggal jatuh tempo.');
    }
  }
  if (signature.method !== 'qr' && !signature.image)
    yield { id: 'pv-signature', message: 'Lengkapi tanda tangan Admin pengaju.' };
}
