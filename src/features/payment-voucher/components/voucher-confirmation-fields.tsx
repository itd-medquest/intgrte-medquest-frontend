'use client';
import { Eye, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { SelectField, SelectFieldOption } from '@/components/ui/select-field';
import { currencyOf, pvMoney, currencyPrefix, fractionDigits } from '../lib/currency';
import type { InvoiceLine, Voucher, FinanceFields, DescriptionRows } from '../types';
import styles from './voucher-document.module.css';

export type VoucherConfirmation = {
  onDescriptionRowsChange: (rows: DescriptionRows) => void;
  onPaymentTypeChange: (type: 'bank' | 'cash') => void;
  onPaidToChange: (paidTo: NonNullable<Voucher['paidTo']>) => void;
  onFinanceChange: (finance: FinanceFields) => void;
};
type SourceActions = {
  onInvoiceChange: (invoice: InvoiceLine) => void;
  onRemoveInvoice: (id: string) => void;
  onReplaceFile: (invoice: InvoiceLine, file?: File) => void;
  onViewSource: (id: string) => void;
};
export function VoucherSourceFields({
  invoices,
  edit,
  formNumber,
  recipient,
}: {
  invoices: InvoiceLine[];
  edit: SourceActions;
  formNumber: string;
  recipient: string;
}) {
  return (
    <section aria-label="Identitas dokumen" className="flex min-w-0 flex-col gap-4">
      {invoices.map((invoice, index) => {
        const prefix = 'pv-' + invoice.id + '-';
        return (
          <div
            key={invoice.id}
            role="group"
            aria-label={`Rincian invoice ${index + 1}`}
            className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {invoices.length > 1 && (
              <strong className="col-span-full truncate text-sm">
                Invoice {index + 1} · {invoice.fileName}
              </strong>
            )}
            <Field>
              <FieldLabel htmlFor={prefix + 'number'}>
                {invoice.manualEntry ? 'Nomor referensi' : 'Nomor invoice'}
              </FieldLabel>
              <Input
                id={prefix + 'number'}
                maxLength={160}
                value={invoice.invoiceNumber}
                placeholder={formNumber.trim() || 'Contoh: INV/001 atau KW/001'}
                onChange={(event) =>
                  edit.onInvoiceChange({ ...invoice, invoiceNumber: event.target.value })
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={prefix + 'vendor'}>
                {invoice.manualEntry ? 'Vendor atau penerima' : 'Nama vendor'}
              </FieldLabel>
              <Input
                id={prefix + 'vendor'}
                maxLength={160}
                value={invoice.vendor}
                placeholder={recipient.trim() || 'Contoh: PT ABC'}
                onChange={(event) =>
                  edit.onInvoiceChange({ ...invoice, vendor: event.target.value })
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={prefix + 'date'}>
                {invoice.manualEntry ? 'Tanggal dokumen' : 'Tanggal invoice'}
              </FieldLabel>
              <DatePicker
                id={prefix + 'date'}
                required
                value={invoice.date}
                onChange={(date) => edit.onInvoiceChange({ ...invoice, date })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={prefix + 'dueDate'}>Jatuh tempo (opsional)</FieldLabel>
              <div className="flex items-center gap-1">
                <DatePicker
                  id={prefix + 'dueDate'}
                  value={invoice.dueDate}
                  onChange={(dueDate) => edit.onInvoiceChange({ ...invoice, dueDate })}
                />
                {invoice.dueDate && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Kosongkan jatuh tempo"
                    onClick={() => edit.onInvoiceChange({ ...invoice, dueDate: '' })}
                  >
                    <X />
                  </Button>
                )}
              </div>
            </Field>
          </div>
        );
      })}
      <p className="m-0 text-xs text-muted-foreground">
        Jika kosong, nomor referensi mengikuti No. Faktur / No. Form dan vendor mengikuti Paid To.
      </p>
      {!invoices[0]?.manualEntry && (
        <details className="min-w-0 rounded-xl border border-border px-4 py-3">
          <summary className="cursor-pointer text-sm font-medium">
            Data invoice sumber ({invoices.length})
          </summary>
          {invoices.map((invoice, index) => (
            <div
              key={invoice.id}
              className="mt-3 grid min-w-0 gap-4 border-t border-border pt-3 md:grid-cols-2"
            >
              <div className="col-span-full flex min-w-0 items-center gap-2">
                <strong className="mr-auto truncate text-sm">
                  {index + 1}. {invoice.fileName}
                </strong>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={`Lihat sumber invoice ${index + 1}`}
                  onClick={() => edit.onViewSource(invoice.id)}
                >
                  <Eye />
                  Sumber
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive"
                  size="icon-sm"
                  aria-label={`Hapus invoice ${index + 1}`}
                  onClick={() => edit.onRemoveInvoice(invoice.id)}
                >
                  <Trash2 />
                </Button>
              </div>
              <div className="flex min-w-0 flex-col gap-3">
                <Field>
                  <FieldLabel htmlFor={`pv-${invoice.id}-description`}>
                    Rincian barang / jasa
                  </FieldLabel>
                  <Textarea
                    id={`pv-${invoice.id}-description`}
                    value={invoice.description}
                    placeholder="Contoh: Jasa kebersihan kantor"
                    onChange={(event) =>
                      edit.onInvoiceChange({ ...invoice, description: event.target.value })
                    }
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`pv-${invoice.id}-file`}>
                    Ganti file invoice {index + 1}
                  </FieldLabel>
                  <Input
                    id={`pv-${invoice.id}-file`}
                    type="file"
                    accept="application/pdf,image/png,image/jpeg,image/webp"
                    onChange={(event) => {
                      edit.onReplaceFile(invoice, event.target.files?.[0]);
                      event.target.value = '';
                    }}
                  />
                </Field>
              </div>
              <InvoiceAmountFields invoice={invoice} index={index} edit={edit} />
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
function InvoiceAmountFields({
  invoice,
  index,
  edit,
}: {
  invoice: InvoiceLine;
  index: number;
  edit: SourceActions;
}) {
  return (
    <div className={styles.invoiceFields}>
      <FieldGroup>
        {(['subtotal', 'tax'] as const).map((key) => (
          <Field key={key}>
            <FieldLabel htmlFor={`pv-${invoice.id}-${key}`}>
              {key === 'subtotal' ? 'Subtotal' : 'Pajak'}
            </FieldLabel>
            <CurrencyInput
              id={`pv-${invoice.id}-${key}`}
              fractionDigits={fractionDigits(currencyOf(invoice))}
              prefix={currencyPrefix(currencyOf(invoice))}
              value={String(invoice[key] || '')}
              onValueChange={(value) =>
                edit.onInvoiceChange({ ...invoice, [key]: Number(value || 0) })
              }
            />
          </Field>
        ))}
      </FieldGroup>
      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <span>Amount invoice {index + 1}</span>
        <strong className="tabular-nums">
          {pvMoney(invoice.subtotal + invoice.tax, currencyOf(invoice))}
        </strong>
      </div>
    </div>
  );
}
export function PaymentTypeFields({
  value,
  onChange,
}: {
  value: 'bank' | 'cash';
  onChange: (value: 'bank' | 'cash') => void;
}) {
  return (
    <fieldset className="flex items-center gap-4">
      <legend className="sr-only">Type</legend>
      {(['bank', 'cash'] as const).map((type) => (
        <label key={type} className={styles.typeChoice}>
          <input
            type="radio"
            name="pv-payment-type"
            value={type}
            checked={value === type}
            onChange={() => onChange(type)}
            className="size-4 min-h-4 shrink-0 p-0 accent-primary"
          />
          <span>{type === 'bank' ? 'Bank' : 'Cash'}</span>
        </label>
      ))}
    </fieldset>
  );
}
export function PaidToFields({
  value,
  paymentType,
  onChange,
  accounts,
}: {
  value: NonNullable<Voucher['paidTo']>;
  paymentType: 'bank' | 'cash';
  onChange: (value: NonNullable<Voucher['paidTo']>) => void;
  accounts: NonNullable<InvoiceLine['paymentAccounts']>;
}) {
  const selected = accounts.findIndex(
    (account) =>
      account.bank === value.bank &&
      account.accountNumber === value.accountNumber &&
      account.name === value.name,
  );
  return (
    <div className={styles.invoiceFields}>
      {paymentType === 'bank' && accounts.length > 1 && (
        <Field>
          <FieldLabel htmlFor="pv-recipient-account">Rekening vendor</FieldLabel>
          <SelectField
            id="pv-recipient-account"
            value={selected < 0 ? '' : String(selected)}
            onValueChange={(key) =>
              onChange(
                key === ''
                  ? { ...value, bank: '', accountNumber: '' }
                  : { ...accounts[Number(key)] },
              )
            }
          >
            <SelectFieldOption value="">Pilih rekening tujuan / isi manual</SelectFieldOption>
            {accounts.map((account, index) => (
              <SelectFieldOption
                key={`${account.bank}:${account.accountNumber}`}
                value={String(index)}
              >
                {account.bank} · {account.accountNumber} · {account.name}
              </SelectFieldOption>
            ))}
          </SelectField>
        </Field>
      )}
      {(
        [
          ['name', 'Paid to'],
          ['bank', 'Nama bank penerima'],
          ['accountNumber', 'Nomor rekening penerima'],
        ] as const
      )
        .filter(([key]) => key === 'name' || paymentType === 'bank')
        .map(([key, label]) => (
          <Field key={key}>
            <FieldLabel htmlFor={`pv-paidto-${key}`} className="sr-only">
              {label}
            </FieldLabel>
            <Input
              id={`pv-paidto-${key}`}
              value={value[key]}
              maxLength={160}
              inputMode={key === 'accountNumber' ? 'numeric' : undefined}
              placeholder={
                key === 'name'
                  ? 'Contoh: PT ABC'
                  : key === 'bank'
                    ? 'Contoh: BCA'
                    : 'Contoh: 0012345678'
              }
              onChange={(event) => onChange({ ...value, [key]: event.target.value })}
            />
          </Field>
        ))}
    </div>
  );
}
