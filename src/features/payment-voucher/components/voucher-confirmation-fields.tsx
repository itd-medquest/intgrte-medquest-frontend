'use client';
import { Eye, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { SelectField, SelectFieldOption } from '@/components/ui/select-field';
import { currencyOf, pvMoney, currencyPrefix, fractionDigits } from '../lib/currency';
import type { InvoiceLine, Voucher, FinanceFields, DescriptionRows } from '../types';
import styles from './voucher-document.module.css';

export type VoucherConfirmation = {
  onDescriptionRowsChange: (rows: DescriptionRows) => void;
  onInvoiceChange: (invoice: InvoiceLine) => void;
  onRemoveInvoice: (id: string) => void;
  onReplaceFile: (invoice: InvoiceLine, file?: File) => void;
  onViewSource: (id: string) => void;
  onPaymentTypeChange: (type: 'bank' | 'cash') => void;
  onPaidToChange: (paidTo: NonNullable<Voucher['paidTo']>) => void;
  onFinanceChange: (finance: FinanceFields) => void;
};
export function InvoiceDescriptionFields({
  invoice,
  index,
  edit,
}: {
  invoice: InvoiceLine;
  index: number;
  edit: VoucherConfirmation;
}) {
  return (
    <div className={styles.invoiceFields}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>Invoice {index + 1}</strong>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Lihat sumber invoice ${index + 1}`}
            onClick={() => edit.onViewSource(invoice.id)}
          >
            <Eye data-icon="inline-start" />
            Sumber
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="icon-sm"
            aria-label={`Hapus invoice ${index + 1}`}
            onClick={() => edit.onRemoveInvoice(invoice.id)}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={`pv-${invoice.id}-number`}>Nomor invoice</FieldLabel>
          <Input
            id={`pv-${invoice.id}-number`}
            required
            value={invoice.invoiceNumber}
            maxLength={160}
            onChange={(event) =>
              edit.onInvoiceChange({ ...invoice, invoiceNumber: event.target.value })
            }
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`pv-${invoice.id}-description`}>Rincian barang / jasa</FieldLabel>
          <Textarea
            id={`pv-${invoice.id}-description`}
            required
            value={invoice.description}
            maxLength={1000}
            onChange={(event) =>
              edit.onInvoiceChange({ ...invoice, description: event.target.value })
            }
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`pv-${invoice.id}-vendor`}>Nama vendor</FieldLabel>
          <Input
            id={`pv-${invoice.id}-vendor`}
            required
            value={invoice.vendor}
            maxLength={160}
            onChange={(event) => edit.onInvoiceChange({ ...invoice, vendor: event.target.value })}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              ['date', 'Tanggal invoice'],
              ['dueDate', 'Jatuh tempo'],
            ] as const
          ).map(([key, label]) => (
            <Field key={key}>
              <FieldLabel htmlFor={`pv-${invoice.id}-${key}`}>{label}</FieldLabel>
              <Input
                id={`pv-${invoice.id}-${key}`}
                type="date"
                required
                value={invoice[key]}
                onChange={(event) =>
                  edit.onInvoiceChange({ ...invoice, [key]: event.target.value })
                }
              />
            </Field>
          ))}
        </div>
        <Field>
          <FieldLabel htmlFor={`pv-${invoice.id}-file`}>Ganti file invoice {index + 1}</FieldLabel>
          <Input
            id={`pv-${invoice.id}-file`}
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            onChange={(event) => {
              edit.onReplaceFile(invoice, event.target.files?.[0]);
              event.target.value = '';
            }}
          />
          <span className="break-all text-xs text-muted-foreground">{invoice.fileName}</span>
        </Field>
      </FieldGroup>
    </div>
  );
}
export function InvoiceAmountFields({
  invoice,
  index,
  edit,
}: {
  invoice: InvoiceLine;
  index: number;
  edit: VoucherConfirmation;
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
              placeholder={label}
              onChange={(event) => onChange({ ...value, [key]: event.target.value })}
            />
          </Field>
        ))}
    </div>
  );
}
