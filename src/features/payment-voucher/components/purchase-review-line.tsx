'use client';

import { useId } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SelectField, SelectFieldOption } from '@/components/ui/select-field';
import { Textarea } from '@/components/ui/textarea';
import { currencyPrefix, fractionDigits, pvMoney, type Currency } from '../lib/currency';
import type { PurchaseReviewIssue } from '../lib/purchase';
import type { PurchaseLine, PurchaseMaster } from '../purchase-types';
import { PurchaseMasterButton } from './purchase-master-picker';

type Props = {
  line: PurchaseLine;
  number: number;
  master?: PurchaseMaster;
  currency: Currency;
  editable: boolean;
  canEditLines: boolean;
  expenseOnly?: boolean;
  payment?: boolean;
  issues: PurchaseReviewIssue[];
  onChange: (patch: Partial<PurchaseLine>) => void;
  onChangeKind: (kind: PurchaseLine['kind']) => void;
  onPick: () => void;
  onRemove: () => void;
};

const moneyField = 'tabular-nums [&_input]:text-right [&_input]:pr-3';
const label = 'text-xs font-medium text-muted-foreground';

export function PurchaseReviewLine({
  line,
  number,
  master,
  currency,
  editable,
  canEditLines,
  expenseOnly,
  payment,
  issues,
  onChange,
  onChangeKind,
  onPick,
  onRemove,
}: Props) {
  const id = useId();
  const item = line.kind === 'item';
  const description = line.description ?? '';
  const name = description || (item ? 'barang/jasa baru' : 'biaya baru');
  const prefix = currencyPrefix(currency);
  const units = master?.units?.length ? master.units : [master?.unitName || line.unitName];
  function control(field: keyof PurchaseLine) {
    const invalid = issues.some((issue) => issue.field === field);
    return {
      id: `${id}-${field}`,
      'aria-invalid': invalid,
      'aria-describedby': invalid ? `${id}-${field}-error` : undefined,
    };
  }
  function error(field: keyof PurchaseLine) {
    const issue = issues.find((issue) => issue.field === field);
    return issue ? <FieldError id={`${id}-${field}-error`}>{issue.message}</FieldError> : null;
  }

  return (
    <li className="min-w-0 rounded-lg border border-border bg-card [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-t-lg bg-table-header px-3 py-2 @lg:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-xs font-semibold tabular-nums text-secondary-foreground">
            {String(number).padStart(2, '0')}
          </span>
          {canEditLines && !expenseOnly ? (
            <SelectField
              aria-label={`Jenis baris ${name}`}
              variant="compact"
              className="h-9 text-sm font-semibold hover:bg-control-hover"
              disabled={!editable}
              value={line.kind}
              onValueChange={(value) => onChangeKind(value === 'expense' ? 'expense' : 'item')}
            >
              <SelectFieldOption value="item">Barang &amp; Jasa</SelectFieldOption>
              <SelectFieldOption value="expense">Biaya Lainnya</SelectFieldOption>
            </SelectField>
          ) : (
            <span className="font-semibold">
              {payment
                ? 'Rincian Pembayaran'
                : expenseOnly
                  ? 'Rincian Beban'
                  : item
                    ? 'Barang & Jasa'
                    : 'Biaya Lainnya'}
            </span>
          )}
        </div>
        {(item || !canEditLines) && (
          <div className="order-last ml-auto flex w-full flex-wrap items-baseline justify-between gap-x-3 @lg:order-none @lg:w-auto">
            <span className={label}>Nominal</span>
            <strong className="font-display text-base tabular-nums">
              {pvMoney(line.amount ?? 0, currency)}
            </strong>
          </div>
        )}
        {canEditLines && (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className={`text-destructive hover:bg-destructive/10 hover:text-destructive ${item ? 'ml-auto @lg:ml-0' : 'ml-auto'}`}
            aria-label={`Hapus ${name}`}
            disabled={!editable}
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        )}
      </div>
      <div className="grid gap-3 p-3 @lg:gap-4 @lg:p-4">
        <div className="grid min-w-0 gap-3 @2xl:grid-cols-2 @2xl:gap-4">
          <Field className="min-w-0 gap-1.5">
            {canEditLines ? (
              <>
                <FieldLabel className={label} htmlFor={`${id}-description`}>
                  Deskripsi PV
                </FieldLabel>
                <Textarea
                  {...control('description')}
                  aria-label={`Deskripsi ${item ? 'barang/jasa' : 'biaya'} ${description || 'baru'}`}
                  className="min-h-15 grow resize-y px-3 py-2 leading-5"
                  disabled={!editable}
                  rows={2}
                  value={description}
                  maxLength={1000}
                  placeholder={item ? 'Deskripsi barang/jasa' : 'Deskripsi biaya'}
                  onChange={(event) => onChange({ description: event.target.value })}
                />
              </>
            ) : (
              <>
                <span className={label}>Deskripsi PV</span>
                <p className="m-0 whitespace-pre-wrap leading-relaxed">{description}</p>
              </>
            )}
            {error('description')}
          </Field>
          <Field className="min-w-0 gap-1.5">
            <FieldLabel className={label} htmlFor={`${id}-masterId`}>
              {item ? 'Barang & jasa Accurate' : 'Akun perkiraan Accurate'}
            </FieldLabel>
            <PurchaseMasterButton
              {...control('masterId')}
              aria-label={`Pilih ${item ? 'barang' : 'akun'} untuk ${name}`}
              name={master?.name}
              code={master?.code}
              placeholder={item ? 'Cari barang atau jasa' : 'Cari akun perkiraan'}
              disabled={!editable}
              onClick={onPick}
              className="min-h-15 grow rounded-lg"
            />
            {error('masterId')}
          </Field>
        </div>
        {item ? (
          <div className="grid min-w-0 gap-3 @lg:grid-cols-2 @lg:gap-4 @min-[52rem]:grid-cols-[1.45fr_1fr_1fr]">
            <div className="grid min-w-0 gap-3 @min-[19rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.65fr)] @lg:col-span-2 @lg:gap-4 @min-[52rem]:col-span-1">
              <Field className="min-w-0 gap-1.5">
                <FieldLabel className={label} htmlFor={`${id}-quantity`}>
                  Kuantitas
                </FieldLabel>
                <Input
                  {...control('quantity')}
                  aria-label={`Kuantitas ${name}`}
                  aria-required
                  type="number"
                  min={0}
                  step="any"
                  className="tabular-nums"
                  value={line.quantity || ''}
                  disabled={!canEditLines || !editable}
                  onChange={(event) => onChange({ quantity: Number(event.target.value) })}
                />
                {error('quantity')}
              </Field>
              <Field className="min-w-0 gap-1.5">
                <FieldLabel className={label} htmlFor={`${id}-unitName`}>
                  Satuan
                </FieldLabel>
                <SelectField
                  {...control('unitName')}
                  aria-label={`Satuan ${name}`}
                  className="h-auto min-h-10.5 py-2 [&_[data-slot=select-value]]:whitespace-normal [&_[data-slot=select-value]]:text-left"
                  value={line.unitName}
                  disabled={!editable || !master}
                  onValueChange={(unitName) => onChange({ unitName })}
                >
                  <SelectFieldOption value="">
                    {master?.itemType === 'SERVICE' && !master.unitName
                      ? 'Tanpa satuan (jasa)'
                      : 'Pilih satuan'}
                  </SelectFieldOption>
                  {units.filter(Boolean).map((unit) => (
                    <SelectFieldOption key={unit} value={unit} className="wrap-anywhere">
                      {unit}
                    </SelectFieldOption>
                  ))}
                </SelectField>
                {error('unitName')}
              </Field>
            </div>
            {(['unitPrice', 'discount'] as const).map((field) => (
              <Field key={field} className="min-w-0 gap-1.5">
                <FieldLabel className={label} htmlFor={`${id}-${field}`}>
                  {field === 'unitPrice' ? 'Harga satuan' : 'Diskon'}
                </FieldLabel>
                <CurrencyInput
                  {...control(field)}
                  aria-label={`${field === 'unitPrice' ? 'Harga' : 'Diskon'} ${name}`}
                  className={moneyField}
                  value={String(line[field])}
                  fractionDigits={6}
                  prefix={prefix}
                  disabled={!canEditLines || !editable}
                  onValueChange={(value) => onChange({ [field]: Number(value) })}
                />
                {error(field)}
              </Field>
            ))}
          </div>
        ) : canEditLines ? (
          <Field className="min-w-0 gap-1.5 @2xl:ml-auto @2xl:max-w-[calc(50%-0.5rem)]">
            <FieldLabel className={label} htmlFor={`${id}-amount`}>
              Nominal
            </FieldLabel>
            <CurrencyInput
              {...control('amount')}
              aria-label={`Nominal ${name}`}
              className={moneyField}
              value={String(line.amount ?? 0)}
              disabled={!editable}
              min={-2147483647}
              prefix={prefix}
              fractionDigits={fractionDigits(currency)}
              onValueChange={(value) => onChange({ amount: Number(value) })}
            />
          </Field>
        ) : null}
        {error('amount')}
      </div>
    </li>
  );
}
