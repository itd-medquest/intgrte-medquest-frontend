'use client';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { signatureQR } from '../lib/signature-qr';
import { Check, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { pvMoney, currencyOf, currencyPrefix, fractionDigits } from '../lib/currency';
import { usePaymentVoucher } from '../hooks/use-payment-voucher';
import {
  emptyFinance,
  invoiceTotals,
  paidDateLabel,
  currencyWords,
  voucherInvoices,
} from '../lib/voucher-format';
import { type Approval, type BusinessRole, type ApprovalTitleRole, type Voucher } from '../types';
import styles from './voucher-document.module.css';
import { ApprovalJobTitle } from './approval-job-title';
import { voucherJobTitles, approvalTitleRoles } from '../lib/approval-title';
import { canApproveVoucher } from '../lib/workflow-view';
import { updateApprovalTitle } from '../services/payment-voucher-api';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { VoucherDescriptionTable } from './voucher-description-table';
import { descriptionTotal, voucherDescriptionRows } from '../lib/description-rows';
import { paymentAccounts } from '../lib/payment-accounts';
import { AccountFields, FinanceTextField } from './voucher-account-fields';
import {
  InvoiceDescriptionFields,
  InvoiceAmountFields,
  PaymentTypeFields,
  PaidToFields,
  type VoucherConfirmation,
} from './voucher-confirmation-fields';

export function SignatureCell({
  approval,
  label,
  documentNumber,
  version,
  voucherId,
  listSignature,
}: {
  approval?: Approval;
  label: string;
  documentNumber: string;
  version: number;
  voucherId: string;
  listSignature: boolean;
}) {
  const [qr, setQr] = useState('');
  useEffect(() => {
    let active = true;
    setQr('');
    if (
      approval?.status === 'approved' &&
      approval.signature?.method === 'qr' &&
      approval.verificationUrl
    )
      signatureQR(
        listSignature
          ? `${approval.verificationUrl}?pv=${encodeURIComponent(voucherId)}`
          : approval.verificationUrl,
      )
        .then((value) => {
          if (active) setQr(value);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [approval, label, documentNumber, version, voucherId, listSignature]);
  return (
    <div className={styles.signature}>
      {approval?.status === 'approved' ? (
        approval.signature?.image ? (
          <img src={approval.signature.image} alt={`Tanda tangan ${approval.name}`} />
        ) : qr ? (
          <img data-qr src={qr} alt={`QR persetujuan ${approval.name}`} />
        ) : (
          <span className={styles.waiting}>Menyiapkan QR persetujuan</span>
        )
      ) : (
        <span className={styles.waiting}>
          {approval?.status === 'returned' ? 'Dikembalikan' : 'Menunggu tanda tangan'}
        </span>
      )}
      {approval?.status === 'approved' && approval.signature?.method !== 'upload' && (
        <small>
          {approval.employeeCode ?? '—'} -{' '}
          {approval.at ? paidDateLabel(approval.at).toUpperCase() : '—'}
        </small>
      )}
    </div>
  );
}
export function VoucherDocument({
  voucher,
  showSummary = true,
  edit,
  onJobTitleChange,
}: {
  voucher: Voucher;
  showSummary?: boolean;
  edit?: VoucherConfirmation;
  onJobTitleChange?: (role: ApprovalTitleRole, value: string) => void;
}) {
  const currency = currencyOf(voucher);
  const money = (value: number) => pvMoney(value, currency);
  const { state, companies, directory, mutate } = usePaymentVoucher();
  const list = state.lists.find((item) => item.voucherIds.includes(voucher.id));
  const invoices = voucherInvoices(voucher);
  const finance = voucher.finance ?? emptyFinance();
  const accounts = finance.accounts.length
    ? finance.accounts
    : Array.from({ length: 3 }, (_, index) => ({
        id: `empty-${index}`,
        account: '',
        reference: '',
        debit: 0,
        credit: 0,
      }));
  const paidAt =
    list?.status === 'done'
      ? (list.paidAt ??
        list.history.findLast((item) => item.action === 'Pembayaran ditandai Selesai')?.at)
      : voucher.payment?.status === 'done'
        ? voucher.payment.paidAt
        : undefined;
  const paidTo = voucher.paidTo ?? { name: voucher.vendor, bank: '', accountNumber: '' };
  const paidDateParts = paidAt
    ? paidDateLabel(paidAt)
        .split(' ')
        .map((part, index) => (index === 1 ? part.slice(0, 3) : part).toUpperCase())
    : ['  ', '   ', '    '];
  const signatures: { label: string; role: BusinessRole; approval?: Approval }[] = [
    {
      label: 'Made by',
      role: 'requester',
      approval: voucher.approvals.find((item) => item.role === 'requester'),
    },
    {
      label: 'Checked by',
      role: 'checker',
      approval:
        voucher.approvals.find((item) => item.role === 'checker') ??
        list?.approvals.find((item) => item.role === 'finance'),
    },
    {
      label: 'Department Head',
      role: 'head',
      approval: voucher.approvals.find((item) => item.role === 'head'),
    },
    {
      label: 'Services',
      role: 'services',
      approval:
        list?.approvals.find((item) => item.role === 'services') ??
        voucher.payment?.servicesApproval,
    },
    {
      label: 'Passed for Receipt',
      role: 'director',
      approval: voucher.approvals.find((item) => item.role === 'director'),
    },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {showSummary && (
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="info">Payment Voucher</Badge>
          <span className="text-xs text-muted-foreground">
            {invoices.length} invoice / {voucher.number}
          </span>
        </div>
      )}
      {edit && (
        <p id="pv-amount-hint" className="m-0 text-xs text-muted-foreground">
          Gunakan nominal minus untuk potongan seperti PPh. Tombol ± mengubah tanda nominal.
        </p>
      )}
      <p className="m-0 text-xs text-muted-foreground mobile:block hidden">
        Geser pratinjau untuk melihat seluruh format PV.
      </p>
      <div
        className={cn(styles.scroll, 'intgrte-scrollbar')}
        tabIndex={0}
        role="region"
        aria-label="Pratinjau format Payment Voucher"
      >
        <article
          className={styles.paper}
          data-editable={edit ? true : undefined}
          aria-label={`Dokumen ${voucher.number}`}
        >
          <header className={styles.header}>
            <div className={styles.company}>
              {companies.find((company) => company.id === voucher.companyId)?.name}
            </div>
            <h2 className={styles.title}>Payment Voucher</h2>
            <span>{voucher.referenceNumber}</span>
          </header>
          <div className={styles.meta}>
            <div className={styles.metaRow}>
              <strong>Reference Number **</strong>
              <span
                className={styles.digits}
                aria-label={`Reference Number ${voucher.referenceNumber ?? ''}`}
              >
                {(voucher.referenceNumber || '    ').split('').map((digit, index) => (
                  <span key={index}>{digit}</span>
                ))}
              </span>
            </div>
            <div className={styles.metaRow}>
              <strong>Paid Date **</strong>
              <span
                className={styles.dateDigits}
                aria-label={paidAt ? `Paid Date ${paidDateLabel(paidAt)}` : 'Paid Date belum diisi'}
              >
                {paidDateParts.map((part, index) => (
                  <span
                    className={styles.digits}
                    key={index}
                    data-date-part={['day', 'month', 'year'][index]}
                    aria-hidden="true"
                  >
                    {part.split('').map((digit, index) => (
                      <span key={index}>{digit === ' ' ? ' ' : digit}</span>
                    ))}
                  </span>
                ))}
              </span>
            </div>
          </div>
          <div className={styles.type}>
            {edit ? (
              <PaymentTypeFields
                value={voucher.paymentType ?? 'bank'}
                onChange={edit.onPaymentTypeChange}
              />
            ) : (
              <>
                <strong>
                  BANK **
                  <span
                    className={styles.box}
                    aria-label={`Bank ${voucher.paymentType !== 'cash' ? 'dipilih' : 'tidak dipilih'}`}
                  >
                    {voucher.paymentType !== 'cash' ? <Check aria-hidden="true" /> : ''}
                  </span>
                </strong>
                <span>or</span>
                <strong>
                  CASH **
                  <span
                    className={styles.box}
                    aria-label={`Cash ${voucher.paymentType === 'cash' ? 'dipilih' : 'tidak dipilih'}`}
                  >
                    {voucher.paymentType === 'cash' ? <Check aria-hidden="true" /> : ''}
                  </span>
                </strong>
              </>
            )}
          </div>
          <table className={styles.table} aria-label="Rincian akun PV">
            <colgroup>
              <col style={{ width: '20%' }} />
              <col style={{ width: '40%' }} />
              <col style={{ width: '20%' }} />
              <col style={{ width: '20%' }} />
            </colgroup>
            <thead>
              <tr>
                {['Chart of Account **', 'Reference **', 'Debit **', 'Credit **'].map((label) => (
                  <th
                    key={label}
                    scope="col"
                    className={label === 'Chart of Account **' ? undefined : styles.columnHeading}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {accounts.map((row, index) => (
                <tr key={row.id}>
                  {edit ? (
                    <AccountFields
                      currency={currency}
                      row={row}
                      index={index}
                      onChange={(value) =>
                        edit.onFinanceChange({
                          ...finance,
                          accounts: accounts.map((account) =>
                            account.id === row.id ? value : account,
                          ),
                        })
                      }
                    />
                  ) : (
                    <>
                      <td>{row.account || ' '}</td>
                      <td>{row.reference}</td>
                      <td className={styles.number}>{row.debit ? money(row.debit) : ''}</td>
                      <td className={styles.number}>{row.credit ? money(row.credit) : ''}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th colSpan={2} className={styles.accountTotalLabel}>
                  Total **
                </th>
                <td className={styles.number}>
                  {accounts.some((row) => row.debit || row.credit)
                    ? money(accounts.reduce((sum, row) => sum + row.debit, 0))
                    : ''}
                </td>
                <td className={styles.number}>
                  {accounts.some((row) => row.debit || row.credit)
                    ? money(accounts.reduce((sum, row) => sum + row.credit, 0))
                    : ''}
                </td>
              </tr>
            </tfoot>
          </table>
          {edit && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={accounts.length >= 30}
              className="mt-2"
              onClick={() =>
                edit.onFinanceChange({
                  ...finance,
                  accounts: [
                    ...accounts,
                    { id: crypto.randomUUID(), account: '', reference: '', debit: 0, credit: 0 },
                  ],
                })
              }
            >
              <Plus data-icon="inline-start" />
              Tambah baris akun
            </Button>
          )}
          <div className={styles.section}>
            <VoucherDescriptionTable voucher={voucher} edit={edit} />
          </div>
          <div className={styles.words}>({currencyWords(voucher.total, currency)})</div>
          <div className={styles.payee}>
            <div className={styles.paidTo}>
              <strong>Paid to:</strong>
              <div>
                {edit ? (
                  <PaidToFields
                    accounts={paymentAccounts(voucherInvoices(voucher))}
                    value={paidTo}
                    paymentType={voucher.paymentType ?? 'bank'}
                    onChange={edit.onPaidToChange}
                  />
                ) : (
                  <>
                    <strong className={styles.line}>{paidTo.name}</strong>
                    {voucher.paymentType !== 'cash' && (
                      <>
                        <span className={styles.line}>{paidTo.bank}</span>
                        <span className={styles.line}>{paidTo.accountNumber}</span>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
            <div className={styles.received}>
              <strong>Received by *:</strong>
              {edit ? (
                <FinanceTextField
                  name="receivedBy"
                  label="Received by"
                  value={finance.receivedBy}
                  onChange={(value) => edit.onFinanceChange({ ...finance, receivedBy: value })}
                />
              ) : (
                <p className={styles.line}>{finance.receivedBy || ' '}</p>
              )}
            </div>
          </div>
          <table
            className={`${styles.table} ${styles.signatures}`}
            aria-label="Lima tanda tangan PV"
          >
            <thead>
              <tr>
                <th rowSpan={2} scope="col">
                  Made by *
                </th>
                <th rowSpan={2} scope="col">
                  Checked by *
                </th>
                <th colSpan={2} scope="colgroup">
                  Approved by
                </th>
                <th rowSpan={2} scope="col">
                  Passed for Receipt *
                </th>
              </tr>
              <tr>
                <th scope="col">Department Head *</th>
                <th scope="col">Services *</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                {signatures.map((item) => (
                  <td key={item.label}>
                    <SignatureCell
                      voucherId={voucher.id}
                      listSignature={
                        item.label === 'Services' ||
                        (item.label === 'Checked by' && item.approval?.role === 'finance')
                      }
                      {...item}
                      documentNumber={
                        item.label === 'Services' ||
                        (item.label === 'Checked by' && item.approval?.role === 'finance')
                          ? (list?.number ?? voucher.number)
                          : voucher.number
                      }
                      version={
                        item.label === 'Services' ||
                        (item.label === 'Checked by' && item.approval?.role === 'finance')
                          ? (list?.version ?? voucher.version)
                          : voucher.version
                      }
                    />
                  </td>
                ))}
              </tr>
              <tr className={styles.positionRow}>
                {signatures.map((item) => {
                  const titleRole = approvalTitleRoles.find((role) => role === item.role);
                  const value = titleRole
                    ? voucherJobTitles(
                        voucher,
                        signatures.find((item) => item.role === 'services')?.approval,
                      )[titleRole]
                    : '';
                  const local =
                    titleRole && onJobTitleChange
                      ? (value: string) => onJobTitleChange(titleRole, value)
                      : undefined;
                  const person = directory.find(
                    (person) =>
                      person.companyIds.includes(voucher.companyId) &&
                      (voucher.status === 'checker'
                        ? canApproveVoucher(voucher, person)
                        : ['draft', 'returned'].includes(voucher.status) &&
                          person.role === 'requester' &&
                          voucher.requesterId === person.id),
                  );
                  const signedTitle =
                    voucher.approvalFlow === 'checked-last' &&
                    voucher.status === 'checker' &&
                    item.approval?.status === 'approved';
                  const editable =
                    !edit && !onJobTitleChange && !!person && !!titleRole && !signedTitle;
                  return (
                    <td key={item.label}>
                      <ApprovalJobTitle
                        value={value}
                        label={item.label}
                        onSave={
                          local ??
                          (editable && titleRole
                            ? async (jobTitle) => {
                                await mutate(() =>
                                  updateApprovalTitle('voucher', voucher.id, {
                                    commandId: crypto.randomUUID(),
                                    version: voucher.version,
                                    role: titleRole,
                                    jobTitle,
                                  }),
                                );
                              }
                            : undefined)
                        }
                      />
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
          <div className={styles.footnote}>
            <span>*) Signature, initial name &amp; date</span>
            <span>**) Filled in by FIN personnel</span>
          </div>
        </article>
      </div>
      {descriptionTotal(voucherDescriptionRows(voucher)) !== invoiceTotals(invoices).total && (
        <Alert variant="warning">
          <AlertDescription>
            Total PV {money(descriptionTotal(voucherDescriptionRows(voucher)))} berbeda dari total
            invoice sumber {money(invoiceTotals(invoices).total)}. Periksa kembali pembagian nominal
            sebelum menyetujui.
          </AlertDescription>
        </Alert>
      )}
      {edit && (
        <details className="rounded-xl border border-border p-4">
          <summary className="cursor-pointer text-sm font-medium">
            Data invoice sumber ({invoices.length})
          </summary>
          <p className="my-3 text-xs text-muted-foreground">
            Data hasil OCR disimpan terpisah dari isian PV. Koreksi data sumber bila diperlukan.
          </p>
          <div className="intgrte-scrollbar overflow-auto">
            <table className="w-full min-w-[650px]">
              <tbody>
                {invoices.map((line, index) => (
                  <tr key={line.id} aria-label={`Rincian invoice ${index + 1}`}>
                    <td className="p-3 align-top">
                      <InvoiceDescriptionFields invoice={line} index={index} edit={edit} />
                    </td>
                    <td className="w-[220px] p-3 align-top">
                      <InvoiceAmountFields invoice={line} index={index} edit={edit} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      <p className="m-0 text-xs leading-relaxed text-muted-foreground">
        Pastikan semua data PV sudah benar sebelum menyetujui. Perubahan setelah persetujuan akan
        memerlukan pengembalian PV untuk koreksi. Periksa kembali pembagian nominal agar sesuai
        dengan invoice sumber.
      </p>
    </div>
  );
}
