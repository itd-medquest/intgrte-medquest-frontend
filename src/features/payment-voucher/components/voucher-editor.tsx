'use client';
import { useEffect, useRef, useState } from 'react';
import { Save, Send, Eye, Pencil } from 'lucide-react';
import { Modal } from '@/components/ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SelectField, SelectFieldOption } from '@/components/ui/select-field';
import { currencyOf, currencies, currencyLabels, currencyPrefix, pvMoney } from '../lib/currency';
import { usePaymentVoucher } from '../hooks/use-payment-voucher';
import { savePV } from '../services/payment-voucher-api';
import { getProfile, type UserProfile } from '@/features/auth/services/profile.service';
import { EmployeeCodeModal } from '@/features/auth/components/employee-code-modal';
import { invoiceTotals, voucherInvoices, emptyFinance } from '../lib/voucher-format';
import {
  seedDescriptionRows,
  voucherDescriptionRows,
  addInvoiceDescriptions,
  descriptionTotal,
} from '../lib/description-rows';
import {
  departments,
  type InvoiceLine,
  type Signature,
  type Voucher,
  type FinanceFields,
} from '../types';
import { SignatureInput } from './signature-input';
import { InvoicePreview } from './invoice-preview';
import { VoucherDocument } from './voucher-document';
import type { Approval, BusinessRole } from '../types';
import { readInvoice } from '../services/invoice-reading';
import { paymentAccounts } from '../lib/payment-accounts';
import { InvoiceUpload } from './invoice-upload';
import styles from './voucher-editor.module.css';
import { voucherJobTitles } from '../lib/approval-title';
import { cn } from '@/lib/cn';

export function VoucherEditor({
  previous,
  onClose,
  onSaved,
}: {
  previous?: Voucher;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const { directory, mutate, companies, approvers, saving, state } = usePaymentVoucher();
  const person = directory.find((person) => person.role === 'requester') ?? null;
  const commandId = useRef(crypto.randomUUID());
  const [stage, setStage] = useState<'upload' | 'review'>(previous ? 'review' : 'upload');
  const [showSource, setShowSource] = useState(false);
  const [editing, setEditing] = useState(true);
  const [companyId, setCompanyId] = useState(previous?.companyId ?? person?.companyIds[0] ?? '');
  const [department, setDepartment] = useState(previous?.department ?? 'Operasional');
  const [invoices, setInvoices] = useState<InvoiceLine[]>(() =>
    previous ? voucherInvoices(previous) : [],
  );
  const [paymentType, setPaymentType] = useState<'bank' | 'cash'>(previous?.paymentType ?? 'bank');
  const [descriptionRows, setDescriptionRows] = useState(() =>
    previous ? voucherDescriptionRows(previous) : seedDescriptionRows([]),
  );
  const [paidTo, setPaidTo] = useState(
    previous?.paidTo ?? {
      name: previous?.vendor ?? '',
      bank: '',
      accountNumber: '',
    },
  );
  const [files, setFiles] = useState<Record<string, File>>({});
  const [paidToCustomized, setPaidToCustomized] = useState(!!previous?.paidTo);
  const [activeId, setActiveId] = useState(invoices[0]?.id ?? '');
  const [replaceInitial, setReplaceInitial] = useState(!previous);
  const [reviewed, setReviewed] = useState(false);
  const [signature, setSignature] = useState<Signature>({ method: 'qr' });
  const [approvalJobTitles, setApprovalJobTitles] = useState(() =>
    voucherJobTitles(previous ?? { approvals: [] }),
  );
  const [formNumber, setFormNumber] = useState(previous?.purchaseHeader?.formNumber ?? '');
  const [finance, setFinance] = useState<FinanceFields>(() => {
    const initial = previous?.finance ?? emptyFinance();
    return {
      ...initial,
      accounts: initial.accounts.length
        ? initial.accounts
        : Array.from({ length: 3 }, () => ({
            id: crypto.randomUUID(),
            account: '',
            reference: '',
            debit: 0,
            credit: 0,
          })),
    };
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [checkingCode, setCheckingCode] = useState(false);
  const [codeRequest, setCodeRequest] = useState<{ profile: UserProfile; submit: boolean } | null>(
    null,
  );
  const [progress, setProgress] = useState('');
  const reader = useRef<AbortController | null>(null);
  useEffect(() => () => reader.current?.abort(), []);
  const errorRef = useRef<HTMLDivElement>(null);
  const currency = invoices[0] ? currencyOf(invoices[0]) : currencyOf(previous ?? {});
  const money = (amount: number) => pvMoney(amount, currency);
  const totals = invoiceTotals(invoices);
  const pvTotal = descriptionTotal(descriptionRows);
  const active = invoices.find((line) => line.id === activeId) ?? invoices[0];
  const reference =
    previous?.referenceNumber ??
    (state.nextReferences?.[companyId] === null
      ? ''
      : (state.nextReferences?.[companyId] ?? '0001'));
  function update(line: InvoiceLine) {
    if (line.id === invoices[0]?.id && line.vendor !== invoices[0]?.vendor && !paidToCustomized)
      setPaidTo((current) => ({ ...current, name: line.vendor }));
    setInvoices((current) => current.map((item) => (item.id === line.id ? line : item)));
    setReviewed(false);
    setReplaceInitial(false);
  }
  async function addFiles(selected: File[], replacement?: InvoiceLine) {
    if (!companyId) {
      setError('Pilih perusahaan terlebih dahulu.');
      return;
    }
    if (reader.current || !selected.length) return;
    if (
      selected.some(
        (file) =>
          !['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
          file.size > 10 * 1024 * 1024 ||
          file.size === 0,
      )
    ) {
      setError('Gunakan PDF, PNG, JPG, atau WebP maksimal 10 MB per file.');
      return;
    }
    const retainedFiles = replacement
      ? Object.entries(files)
          .filter(([id]) => id !== replacement.id)
          .map(([, file]) => file)
      : replaceInitial
        ? []
        : Object.values(files);
    const batch = [...retainedFiles, ...selected];
    if (batch.length > 10 || batch.reduce((sum, file) => sum + file.size, 0) > 25 * 1024 * 1024) {
      setError('Maksimal 10 file per PV dan total 25 MB.');
      return;
    }
    const controller = new AbortController();
    reader.current = controller;
    setBusy(true);
    setError('');
    const additions: InvoiceLine[] = [];
    const sources: Record<string, File> = {};
    let recipient: Voucher['paidTo'];
    try {
      for (const [index, file] of selected.entries()) {
        setProgress(
          `Membaca ${index + 1} dari ${selected.length} file: ${file.name}. Scan memerlukan waktu lebih lama.`,
        );
        try {
          const parsed = await readInvoice(file, controller.signal, companyId);
          if (controller.signal.aborted) return;
          if (!recipient) recipient = parsed[0]?.paidTo;
          for (const result of parsed) {
            const line: InvoiceLine = {
              id: crypto.randomUUID(),
              sourceId: result.sourceId,
              vendor: result.vendor,
              currency: currencyOf(result),
              invoiceNumber: result.invoiceNumber,
              date: result.date,
              dueDate: result.dueDate,
              description: result.description,
              subtotal: result.subtotal,
              tax: result.tax,
              items: result.items,
              reading: result.reading,
              paymentAccounts:
                result.paymentAccounts ?? (result.paidTo.accountNumber ? [result.paidTo] : []),
              fileName: file.name,
              sourceKind: 'manual',
            };
            additions.push(line);
            sources[line.id] = file;
          }
        } catch (failure) {
          if (controller.signal.aborted) return;
          const message =
            failure instanceof Error ? failure.message : 'Invoice belum dapat dibaca.';
          const line: InvoiceLine = {
            id: crypto.randomUUID(),
            vendor: '',
            invoiceNumber: '',
            description: '',
            date: '',
            dueDate: '',
            subtotal: 0,
            tax: 0,
            fileName: file.name,
            sourceKind: 'manual',
            reading: {
              method: file.type === 'application/pdf' ? 'text' : 'ocr',
              warnings: [
                message,
                'Lengkapi data manual atau pilih ulang dokumen yang lebih jelas.',
              ],
            },
          };
          additions.push(line);
          sources[line.id] = file;
        }
      }
      if (controller.signal.aborted) return;
      const nextDescriptionRows =
        replaceInitial && !replacement
          ? seedDescriptionRows(additions)
          : addInvoiceDescriptions(descriptionRows, additions, replacement?.id);
      if (nextDescriptionRows.recorded.length > 100) {
        setError('Rincian PV maksimal 100 baris Recorded. Pisahkan invoice ke pengajuan PV lain.');
        return;
      }
      const nextInvoices = replacement
        ? invoices.flatMap((line) => (line.id === replacement.id ? additions : [line]))
        : replaceInitial
          ? additions
          : [...invoices, ...additions];
      if (new Set(nextInvoices.map(currencyOf)).size > 1) {
        setError(
          'Invoice berbeda mata uang tidak dapat digabung dalam satu PV. Upload invoice dengan mata uang yang sama atau buat PV terpisah.',
        );
        return;
      }
      const numbers = new Set(
        nextInvoices
          .map((line) => line.invoiceNumber.trim().toLocaleLowerCase('id-ID'))
          .filter(Boolean),
      );
      if (numbers.size > 1) {
        setError(
          'Nomor invoice berbeda tidak dapat digabung dalam satu PV. Gunakan unggahan dengan nomor invoice yang sama atau buat PV terpisah.',
        );
        return;
      }
      setDescriptionRows(nextDescriptionRows);
      setInvoices(nextInvoices);
      setFiles((current) => ({
        ...Object.fromEntries(Object.entries(current).filter(([id]) => id !== replacement?.id)),
        ...sources,
      }));
      if (!paidToCustomized) {
        const accounts = paymentAccounts(nextInvoices);
        setPaidTo(
          accounts.length === 1
            ? accounts[0]
            : accounts.length > 1
              ? { name: nextInvoices[0]?.vendor ?? '', bank: '', accountNumber: '' }
              : (recipient ?? { name: nextInvoices[0]?.vendor ?? '', bank: '', accountNumber: '' }),
        );
      }
      setStage('review');
      setEditing(true);
      setActiveId(additions[0].id);
      setReplaceInitial(false);
      setReviewed(false);
      setProgress(`${selected.length} file selesai dibaca. Periksa hasilnya pada formulir PV.`);
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      reader.current = null;
    }
  }
  function replaceFile(line: InvoiceLine, file?: File) {
    if (file) void addFiles([file], line);
  }
  async function save(submit: boolean) {
    if (reader.current || checkingCode) return;
    setCheckingCode(true);
    try {
      if (!person) throw new Error('Akun Anda belum ditugaskan sebagai Admin pengaju.');
      if (submit && invoices.some((invoice) => !invoice.sourceId))
        throw new Error(
          'Ada file yang belum terunggah. Upload ulang dokumen sumber sebelum menyimpan.',
        );
      if (new Set(invoices.map(currencyOf)).size > 1)
        throw new Error('Invoice berbeda mata uang tidak dapat digabung dalam satu PV.');
      const profile = submit ? await getProfile() : null;
      if (profile && !profile.employeeCode) {
        setCodeRequest({ profile, submit });
        return;
      }
      const result = await mutate(() =>
        savePV(
          {
            commandId: commandId.current,
            companyId,
            department,
            invoices,
            paymentType,
            paidTo: { ...paidTo, name: paidTo.name || invoices[0]?.vendor || '' },
            submit,
            reviewed,
            signature,
            approvalJobTitles,
            purchaseHeader: {
              formNumber,
              invoiceNumber: invoices[0]?.invoiceNumber ?? '',
              date: invoices[0]?.date ?? '',
              paymentTerm: previous?.purchaseHeader?.paymentTerm ?? 'C.O.D',
              description: previous?.purchaseHeader?.description ?? '',
            },
            expectedVersion: previous?.version,
            finance,
            descriptionRows,
          },
          previous?.id,
        ),
      );
      onSaved(result.id);
    } catch (error) {
      setEditing(true);
      setError(error instanceof Error ? error.message : 'Pengajuan belum tersimpan.');
      requestAnimationFrame(() => errorRef.current?.scrollIntoView({ block: 'nearest' }));
    } finally {
      setCheckingCode(false);
    }
  }
  function pendingApproval(role: BusinessRole): Approval {
    if (role === 'requester')
      return {
        role,
        personId: person?.id ?? '',
        name: person?.name ?? 'Admin pengaju',
        jobTitle: approvalJobTitles.requester,
        status: 'pending',
      };
    const pic = approvers.find(
      (item) =>
        item.companyId === companyId &&
        item.role === role &&
        (!item.department || item.department === department),
    );
    return {
      role,
      personId: pic?.personId ?? '',
      name: pic?.name ?? 'Belum ditugaskan',
      eligibleApprovers: pic?.eligibleApprovers,
      status: 'pending',
    };
  }
  const first = invoices[0];
  const preview: Voucher = {
    id: previous?.id ?? 'pv-confirmation-preview',
    number: previous?.number ?? 'Pengajuan baru',
    companyId,
    department,
    currency,
    vendor: first?.vendor ?? '',
    invoiceNumber: invoices.map((line) => line.invoiceNumber).join(', '),
    date: first?.date ?? '',
    dueDate: first?.dueDate ?? '',
    description: invoices.map((line) => line.description).join('; '),
    ...totals,
    total: pvTotal,
    descriptionRows,
    fileName: first?.fileName ?? '',
    sourceKind: first?.sourceKind ?? 'manual',
    requesterId: person?.id ?? '',
    requester: person?.name ?? '',
    status: 'draft',
    version: (previous?.version ?? 0) + 1,
    approvalJobTitles,
    approvals: [
      pendingApproval('requester'),
      pendingApproval('checker'),
      pendingApproval('head'),
      pendingApproval('director'),
    ],
    history: previous?.history ?? [],
    createdAt: previous?.createdAt ?? new Date().toISOString(),
    invoices,
    referenceNumber: reference,
    paymentType,
    paidTo,
    finance,
  };
  const uploadControl = (
    <InvoiceUpload
      busy={busy}
      progress={progress}
      onFiles={(selected) => {
        void addFiles(selected);
      }}
    />
  );
  function removeInvoice(id: string) {
    setDescriptionRows((current) => addInvoiceDescriptions(current, [], id));
    const remaining = invoices.filter((line) => line.id !== id);
    setInvoices(remaining);
    setFiles((current) =>
      Object.fromEntries(Object.entries(current).filter(([key]) => key !== id)),
    );
    if (!paidToCustomized)
      setPaidTo((current) => ({ ...current, name: remaining[0]?.vendor ?? '' }));
    setReviewed(false);
    setReplaceInitial(false);
  }
  return (
    <Modal
      title={
        stage === 'upload' ? 'Upload invoice untuk Payment Voucher' : 'Konfirmasi Payment Voucher'
      }
      onClose={onClose}
      className={cn(stage === 'upload' ? 'w-[min(1200px,calc(100vw-2rem))]' : styles.review)}
    >
      <form
        className={stage === 'review' ? styles.form : 'flex flex-col gap-6 p-6 mobile:p-4'}
        aria-busy={busy}
        onSubmit={(event) => {
          event.preventDefault();
          save(true);
        }}
      >
        <fieldset
          disabled={busy || saving}
          className={stage === 'review' ? styles.body : 'flex min-w-0 flex-col gap-6'}
        >
          <Alert variant="info">
            <AlertDescription>
              {stage === 'upload'
                ? 'Upload satu atau beberapa invoice. Sistem membaca dokumen dan menyiapkan rincian dalam format Payment Voucher.'
                : 'Periksa hasil pembacaan pada formulir PV sebelum menandatangani. Koreksi data yang belum sesuai dengan invoice sumber.'}
            </AlertDescription>
          </Alert>
          {error && (
            <div ref={errorRef} tabIndex={-1}>
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {stage === 'review' && (
              <Field>
                <FieldLabel htmlFor="pv-purchase-form">No. Form Faktur Pembelian</FieldLabel>
                <Input
                  id="pv-purchase-form"
                  maxLength={160}
                  value={formNumber}
                  onChange={(event) => setFormNumber(event.target.value)}
                  placeholder="Diisi manual; dapat dilengkapi Checked by"
                />
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor="pv-company">Perusahaan</FieldLabel>
              <SelectField
                id="pv-company"
                disabled={!!previous || invoices.length > 0}
                value={companyId}
                onValueChange={(value) => {
                  setCompanyId(value);
                  setReviewed(false);
                }}
              >
                {companies
                  .filter((company) => person?.companyIds.includes(company.id))
                  .map((company) => (
                    <SelectFieldOption key={company.id} value={company.id}>
                      {company.name}
                    </SelectFieldOption>
                  ))}
              </SelectField>
            </Field>
            <Field>
              <FieldLabel htmlFor="pv-department">Departemen</FieldLabel>
              <SelectField
                id="pv-department"
                value={department}
                onValueChange={(value) => {
                  setDepartment(value);
                  setReviewed(false);
                }}
              >
                {departments.map((value) => (
                  <SelectFieldOption key={value} value={value}>
                    {value}
                  </SelectFieldOption>
                ))}
              </SelectField>
            </Field>
          </div>
          {stage === 'review' && (
            <Field>
              <FieldLabel htmlFor="pv-currency">Mata uang PV</FieldLabel>
              <SelectField
                id="pv-currency"
                value={currency}
                onValueChange={(value) => {
                  const selectedCurrency = currencies.find((currency) => currency === value);
                  if (!selectedCurrency) return;
                  setInvoices((current) =>
                    current.map((line) => ({ ...line, currency: selectedCurrency })),
                  );
                  setReviewed(false);
                }}
              >
                {currencies.map((code) => (
                  <SelectFieldOption key={code} value={code}>
                    {currencyPrefix(code)} — {currencyLabels[code]}
                  </SelectFieldOption>
                ))}
              </SelectField>
              <p className="m-0 text-xs text-muted-foreground">
                Berlaku untuk seluruh invoice dalam PV ini. Koreksi jika hasil OCR keliru; gabungkan
                hanya invoice dengan mata uang yang sama.
              </p>
            </Field>
          )}
          {stage === 'review' && invoices.some((line) => line.reading) && (
            <Alert variant="warning">
              <AlertDescription>
                <div className="flex flex-col gap-2">
                  {invoices
                    .filter((line) => line.reading)
                    .map((line) => (
                      <div key={line.id}>
                        <strong>{line.fileName}</strong>
                        <span>
                          {' '}
                          · {line.reading?.method === 'ocr' ? 'OCR' : 'Teks PDF'}
                          {line.reading?.confidence !== undefined
                            ? ` · Keyakinan ${Math.round(line.reading.confidence)}%`
                            : ''}
                        </span>
                        {line.reading?.warnings.map((warning) => (
                          <p key={warning} className="m-0">
                            {warning}
                          </p>
                        ))}
                      </div>
                    ))}
                </div>
              </AlertDescription>
            </Alert>
          )}
          {stage === 'upload' ? (
            <>
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Invoice sumber</CardTitle>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Setelah upload, setiap invoice menjadi satu baris Description dan Amount pada
                      PV.
                    </p>
                  </div>
                </CardHeader>
                <CardContent className="pb-5">{uploadControl}</CardContent>
              </Card>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Badge variant="info">{invoices.length} invoice</Badge>
                  <span className="text-sm text-muted-foreground">Konfirmasi dalam format PV</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!invoices.length}
                    onClick={() => setEditing((value) => !value)}
                  >
                    {editing ? (
                      <Eye data-icon="inline-start" />
                    ) : (
                      <Pencil data-icon="inline-start" />
                    )}
                    {editing ? 'Lihat tampilan akhir' : 'Koreksi data PV'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!invoices.length}
                    onClick={() => setShowSource(true)}
                  >
                    <Eye data-icon="inline-start" />
                    Lihat invoice sumber
                  </Button>
                </div>
              </div>
              {invoices.length ? (
                <div className={styles.paper}>
                  <VoucherDocument
                    voucher={preview}
                    onJobTitleChange={(role, value) =>
                      setApprovalJobTitles((current) => ({ ...current, [role]: value }))
                    }
                    edit={
                      editing
                        ? {
                            onInvoiceChange: update,
                            onDescriptionRowsChange: (value) => {
                              setDescriptionRows(value);
                              setReviewed(false);
                            },
                            onFinanceChange: (value) => {
                              setFinance(value);
                              setReviewed(false);
                            },
                            onRemoveInvoice: removeInvoice,
                            onReplaceFile: replaceFile,
                            onViewSource: (id) => {
                              setActiveId(id);
                              setShowSource(true);
                            },
                            onPaymentTypeChange: (value) => {
                              setPaymentType(value);
                              setReviewed(false);
                            },
                            onPaidToChange: (value) => {
                              if (value.name !== paidTo.name) setPaidToCustomized(true);
                              setPaidTo(value);
                              setReviewed(false);
                            },
                          }
                        : undefined
                    }
                  />
                </div>
              ) : (
                <Alert variant="warning">
                  <AlertDescription>
                    Belum ada invoice. Upload dokumen sumber untuk melanjutkan.
                  </AlertDescription>
                </Alert>
              )}
              <div className="flex flex-col gap-4 rounded-2xl border border-border p-4">
                {uploadControl}
              </div>
              <SignatureInput value={signature} onChange={setSignature} name="Admin pengaju" />
              <Field orientation="horizontal">
                <Checkbox
                  id="pv-reviewed"
                  checked={reviewed}
                  onCheckedChange={(value) => setReviewed(value === true)}
                />
                <FieldLabel htmlFor="pv-reviewed">
                  Saya telah memeriksa invoice dan rincian pengajuan.
                </FieldLabel>
              </Field>
            </>
          )}
        </fieldset>
        {stage === 'review' && (
          <div className={styles.footer} role="group" aria-label="Aksi konfirmasi Payment Voucher">
            <div>
              <p className="m-0 text-xs text-muted-foreground">Total {invoices.length} invoice</p>
              <strong className="text-lg tabular-nums">{money(pvTotal)}</strong>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy || saving || checkingCode}
                onClick={() => save(false)}
              >
                <Save data-icon="inline-start" />
                Simpan draft
              </Button>
              <Button
                type="submit"
                disabled={busy || saving || checkingCode || !reviewed || !invoices.length}
              >
                <Send data-icon="inline-start" />
                Tanda tangani &amp; ajukan
              </Button>
            </div>
          </div>
        )}
      </form>
      {codeRequest && (
        <EmployeeCodeModal
          profile={codeRequest.profile}
          onClose={() => setCodeRequest(null)}
          onSaved={() => {
            const submit = codeRequest.submit;
            setCodeRequest(null);
            void save(submit);
          }}
        />
      )}
      {showSource && active && (
        <Modal
          title="Invoice sumber"
          onClose={() => setShowSource(false)}
          className="flex h-[94dvh] max-h-[94dvh] w-[min(860px,calc(100vw-2rem))] flex-col"
        >
          <div className="flex min-h-0 flex-1 flex-col gap-3 px-6 py-4 mobile:px-4">
            <Field>
              <FieldLabel htmlFor="pv-preview-invoice">Invoice yang ditampilkan</FieldLabel>
              <SelectField id="pv-preview-invoice" value={active.id} onValueChange={setActiveId}>
                {invoices.map((line, index) => (
                  <SelectFieldOption key={line.id} value={line.id}>
                    {index + 1}. {line.invoiceNumber || line.fileName}
                  </SelectFieldOption>
                ))}
              </SelectField>
            </Field>
            <div className="min-h-48 flex-1 [--invoice-preview-height:100%]">
              <InvoicePreview invoice={active} file={files[active.id]} />
            </div>
          </div>
        </Modal>
      )}
    </Modal>
  );
}
