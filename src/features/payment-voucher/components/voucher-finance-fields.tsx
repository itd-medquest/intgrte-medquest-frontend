'use client';
import { currencyPrefix, fractionDigits, type Currency } from '../lib/currency';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { FinanceFields } from '../types';
export function VoucherFinanceFields({
  value,
  currency = 'IDR',
  onChange,
  prefix,
}: {
  value: FinanceFields;
  currency?: Currency;
  onChange: (value: FinanceFields) => void;
  prefix: string;
}) {
  return (
    <FieldGroup>
      <FieldDescription>
        Opsional. Boleh dikosongkan; rincian invoice dan total pengajuan tetap mengikuti data Admin.
      </FieldDescription>
      <div className="grid gap-4 sm:grid-cols-2">
        {(
          [
            ['recordedNumber', 'Recorded Number'],
            ['outgoingNumber', 'Outgoing Number'],
            ['entryRecorded', 'Entry by / Recorded'],
            ['entryPaid', 'Entry by / Paid'],
            ['receivedBy', 'Received by'],
          ] as const
        ).map(([key, label]) => (
          <Field key={key}>
            <FieldLabel htmlFor={`${prefix}-${key}`}>{label}</FieldLabel>
            <Input
              id={`${prefix}-${key}`}
              maxLength={160}
              value={value[key]}
              onChange={(event) => onChange({ ...value, [key]: event.target.value })}
            />
          </Field>
        ))}
      </div>
      {value.accounts.map((row, index) => (
        <div key={row.id} className="flex flex-col gap-4 rounded-2xl border border-border p-4">
          <div className="flex items-center justify-between">
            <strong className="text-sm">Baris akun {index + 1}</strong>
            <Button
              type="button"
              variant="destructive"
              size="icon"
              aria-label={`Hapus baris akun ${index + 1}`}
              onClick={() =>
                onChange({
                  ...value,
                  accounts: value.accounts.filter((item) => item.id !== row.id),
                })
              }
            >
              <Trash2 />
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {(['account', 'reference', 'debit', 'credit'] as const).map((key) => (
              <Field key={key}>
                <FieldLabel htmlFor={`${prefix}-${row.id}-${key}`}>
                  {key === 'account'
                    ? 'Chart of Account'
                    : key === 'reference'
                      ? 'Reference'
                      : key === 'debit'
                        ? 'Debit'
                        : 'Credit'}
                </FieldLabel>
                {key === 'debit' || key === 'credit' ? (
                  <CurrencyInput
                    id={`${prefix}-${row.id}-${key}`}
                    fractionDigits={fractionDigits(currency)}
                    prefix={currencyPrefix(currency)}
                    value={String(row[key] || '')}
                    onValueChange={(input) =>
                      onChange({
                        ...value,
                        accounts: value.accounts.map((item) =>
                          item.id === row.id ? { ...item, [key]: Number(input || 0) } : item,
                        ),
                      })
                    }
                  />
                ) : (
                  <Input
                    id={`${prefix}-${row.id}-${key}`}
                    value={row[key]}
                    maxLength={160}
                    onChange={(event) =>
                      onChange({
                        ...value,
                        accounts: value.accounts.map((item) =>
                          item.id === row.id ? { ...item, [key]: event.target.value } : item,
                        ),
                      })
                    }
                  />
                )}
              </Field>
            ))}
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="self-start"
        onClick={() =>
          onChange({
            ...value,
            accounts: [
              ...value.accounts,
              { id: crypto.randomUUID(), account: '', reference: '', debit: 0, credit: 0 },
            ],
          })
        }
      >
        <Plus data-icon="inline-start" />
        Tambah baris akun
      </Button>
    </FieldGroup>
  );
}
