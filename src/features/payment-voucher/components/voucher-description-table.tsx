'use client';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Field, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { pvMoney, currencyOf, currencyPrefix, fractionDigits } from '../lib/currency';
import { voucherDescriptionRows, descriptionTotal } from '../lib/description-rows';
import { emptyFinance } from '../lib/voucher-format';
import type { DescriptionRows, Voucher } from '../types';
import type { VoucherConfirmation } from './voucher-confirmation-fields';
import { FinanceTextField } from './voucher-account-fields';
import { EndOfDataCell } from './end-of-data-cell';
import styles from './voucher-document.module.css';

export function VoucherDescriptionTable({
  voucher,
  edit,
}: {
  voucher: Voucher;
  edit?: VoucherConfirmation;
}) {
  const currency = currencyOf(voucher);
  const money = (value: number) => pvMoney(value, currency);
  const rows = voucherDescriptionRows(voucher);
  const finance = voucher.finance ?? emptyFinance();
  const allRows = [...rows.recorded, ...rows.paid];
  const lastUsed = allRows.reduce(
    (last, row, index) => (row.description.trim() || row.amount !== null ? index : last),
    -1,
  );
  const emptyStart = lastUsed + 1;
  const emptyCount = allRows.length - emptyStart;
  return (
    <table className={styles.table} aria-label="Deskripsi dan amount PV">
      <colgroup>
        <col style={{ width: '18%' }} />
        <col style={{ width: '15%' }} />
        <col style={{ width: '45%' }} />
        <col style={{ width: '22%' }} />
      </colgroup>
      <thead>
        <tr>
          {['Document Recorded **', 'Entry by */**', 'Description', 'Amount'].map((label) => (
            <th
              key={label}
              scope="col"
              className={
                label === 'Description' || label === 'Amount' ? styles.columnHeading : undefined
              }
            >
              {label}
            </th>
          ))}
        </tr>
      </thead>
      {(['recorded', 'paid'] as const).map((section) => {
        const label = section === 'recorded' ? 'Recorded' : 'Paid';
        const numberKey = section === 'recorded' ? 'recordedNumber' : 'outgoingNumber';
        const entryKey = section === 'recorded' ? 'entryRecorded' : 'entryPaid';
        const numberLabel = section === 'recorded' ? 'Recorded Number' : 'Outgoing Number';
        const change = (value: DescriptionRows[typeof section]) =>
          edit?.onDescriptionRowsChange({ ...rows, [section]: value });
        return (
          <tbody key={section} aria-label={`Bagian ${label}`}>
            {rows[section].map((row, index) => {
              const position = (section === 'paid' ? rows.recorded.length : 0) + index;
              return (
                <tr key={row.id} className={styles.descriptionRow}>
                  {index === 0 && (
                    <>
                      <td rowSpan={rows[section].length + (edit ? 1 : 0)}>
                        {numberLabel}:
                        {edit ? (
                          <FinanceTextField
                            name={numberKey}
                            label={numberLabel}
                            value={finance[numberKey]}
                            onChange={(value) =>
                              edit.onFinanceChange({ ...finance, [numberKey]: value })
                            }
                          />
                        ) : (
                          <span className={styles.line}>{finance[numberKey]}</span>
                        )}
                      </td>
                      <td rowSpan={rows[section].length + (edit ? 1 : 0)}>
                        {label}
                        {edit ? (
                          <FinanceTextField
                            name={entryKey}
                            label={`Entry by ${label}`}
                            value={finance[entryKey]}
                            onChange={(value) =>
                              edit.onFinanceChange({ ...finance, [entryKey]: value })
                            }
                          />
                        ) : (
                          <span className={styles.line}>{finance[entryKey]}</span>
                        )}
                      </td>
                    </>
                  )}
                  {!edit && voucher.endOfData && position >= emptyStart ? (
                    <EndOfDataCell
                      index={position - emptyStart}
                      count={emptyCount}
                      stamp={voucher.endOfData}
                    />
                  ) : (
                    <>
                      <td className={styles.descriptionCell}>
                        {edit ? (
                          <Field>
                            <FieldLabel className="sr-only" htmlFor={`pv-description-${row.id}`}>
                              Description {label} baris {index + 1}
                            </FieldLabel>
                            <Textarea
                              id={`pv-description-${row.id}`}
                              rows={1}
                              maxLength={1000}
                              value={row.description}
                              onChange={(event) =>
                                change(
                                  rows[section].map((item) =>
                                    item.id === row.id
                                      ? { ...item, description: event.target.value }
                                      : item,
                                  ),
                                )
                              }
                            />
                          </Field>
                        ) : (
                          <span className={styles.descriptionText}>
                            {row.description || '\u00a0'}
                          </span>
                        )}
                      </td>
                      <td className={styles.number}>
                        {edit ? (
                          <div className="flex items-start gap-2">
                            <Field className="min-w-0 flex-1">
                              <FieldLabel className="sr-only" htmlFor={`pv-amount-${row.id}`}>
                                Amount {label} baris {index + 1}
                              </FieldLabel>
                              <CurrencyInput
                                id={`pv-amount-${row.id}`}
                                fractionDigits={fractionDigits(currency)}
                                prefix={currencyPrefix(currency)}
                                min={-2147483647}
                                aria-describedby="pv-amount-hint"
                                value={row.amount === null ? '' : String(row.amount)}
                                suffix={
                                  row.amount ? (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-sm"
                                      aria-label={`Potongan ${label} baris ${index + 1}`}
                                      aria-pressed={(row.amount ?? 0) < 0}
                                      title="Ubah tanda nominal: penambahan atau potongan"
                                      onClick={() =>
                                        change(
                                          rows[section].map((item) =>
                                            item.id === row.id
                                              ? { ...item, amount: -(item.amount ?? 0) }
                                              : item,
                                          ),
                                        )
                                      }
                                    >
                                      <span aria-hidden="true">±</span>
                                    </Button>
                                  ) : undefined
                                }
                                onValueChange={(value) =>
                                  change(
                                    rows[section].map((item) =>
                                      item.id === row.id
                                        ? { ...item, amount: value === '' ? null : Number(value) }
                                        : item,
                                    ),
                                  )
                                }
                              />
                            </Field>
                            {index >= 5 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="size-9 shrink-0 text-destructive"
                                aria-label={`Hapus baris ${label} ${index + 1}`}
                                onClick={() =>
                                  change(rows[section].filter((item) => item.id !== row.id))
                                }
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            )}
                          </div>
                        ) : row.amount === null ? (
                          ''
                        ) : (
                          money(row.amount)
                        )}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
            {edit && (
              <tr>
                <td colSpan={2}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={rows[section].length >= 100}
                    onClick={() =>
                      change([
                        ...rows[section],
                        { id: crypto.randomUUID(), description: '', amount: null },
                      ])
                    }
                  >
                    <Plus data-icon="inline-start" />
                    Tambah baris {label}
                  </Button>
                </td>
              </tr>
            )}
          </tbody>
        );
      })}
      <tfoot>
        <tr>
          <th colSpan={3} className={styles.totalLabel}>
            Total
          </th>
          <td className={styles.number}>
            <strong>{money(descriptionTotal(rows))}</strong>
          </td>
        </tr>
      </tfoot>
    </table>
  );
}
