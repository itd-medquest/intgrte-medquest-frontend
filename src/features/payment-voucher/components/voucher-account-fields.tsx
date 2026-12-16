'use client';
import { currencyPrefix, fractionDigits, type Currency } from '../lib/currency';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/currency-input';
import type { AccountingLine } from '../types';

export function AccountFields({
  row,
  index,
  currency = 'IDR',
  onChange,
}: {
  row: AccountingLine;
  index: number;
  currency?: Currency;
  onChange: (value: AccountingLine) => void;
}) {
  return (
    <>
      {(['account', 'reference', 'debit', 'credit'] as const).map((key) => {
        const label = {
          account: 'Chart of Account',
          reference: 'Reference',
          debit: 'Debit',
          credit: 'Credit',
        }[key];
        const id = `pv-account-${row.id}-${key}`;
        return (
          <td key={key}>
            <Field>
              <FieldLabel htmlFor={id} className="sr-only">
                {label} baris {index + 1}
              </FieldLabel>
              {key === 'debit' || key === 'credit' ? (
                <CurrencyInput
                  id={id}
                  value={String(row[key] || '')}
                  fractionDigits={fractionDigits(currency)}
                  prefix={currencyPrefix(currency)}
                  onValueChange={(value) => onChange({ ...row, [key]: Number(value || 0) })}
                />
              ) : (
                <Input
                  id={id}
                  value={row[key]}
                  maxLength={255}
                  onChange={(event) => onChange({ ...row, [key]: event.target.value })}
                />
              )}
            </Field>
          </td>
        );
      })}
    </>
  );
}
export function FinanceTextField({
  name,
  label,
  value,
  onChange,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={`pv-finance-${name}`} className="sr-only">
        {label}
      </FieldLabel>
      <Input
        id={`pv-finance-${name}`}
        value={value}
        maxLength={255}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}
