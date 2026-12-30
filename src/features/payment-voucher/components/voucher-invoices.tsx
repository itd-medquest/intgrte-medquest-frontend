'use client';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Field, FieldLabel } from '@/components/ui/field';
import { SelectField, SelectFieldOption } from '@/components/ui/select-field';
import type { Voucher } from '../types';
import { voucherInvoices } from '../lib/voucher-format';
import { VoucherAttachments } from './voucher-attachments';
import { InvoicePreview } from './invoice-preview';
export function VoucherInvoices({ voucher }: { voucher: Voucher }) {
  const invoices = voucherInvoices(voucher);
  const [selected, setSelected] = useState(invoices[0]?.id);
  const invoice = invoices.find((item) => item.id === selected) ?? invoices[0];
  if (invoice?.manualEntry)
    return voucher.attachments?.length ? (
      <VoucherAttachments files={voucher.attachments} />
    ) : (
      <p className="text-sm text-muted-foreground">PV diisi manual tanpa lampiran.</p>
    );
  if (!invoice) return null;
  return (
    <div className="flex flex-col gap-4">
      <VoucherAttachments files={voucher.attachments ?? []} />
      <Field>
        <FieldLabel htmlFor="pv-source-selected">Invoice sumber ({invoices.length})</FieldLabel>
        <SelectField id="pv-source-selected" value={invoice.id} onValueChange={setSelected}>
          {invoices.map((line, index) => (
            <SelectFieldOption key={line.id} value={line.id}>
              {index + 1}. {line.invoiceNumber} / {line.fileName}
            </SelectFieldOption>
          ))}
        </SelectField>
      </Field>
      <Badge variant="outline" className="max-w-full self-start whitespace-normal break-all">
        {invoice.fileName}
      </Badge>
      <InvoicePreview invoice={invoice} />
    </div>
  );
}
