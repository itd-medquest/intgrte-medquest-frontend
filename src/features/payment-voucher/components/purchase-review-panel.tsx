'use client';
import { useEffect, useRef, useState } from 'react';
import { Save, Search, RefreshCw, Plus, Trash2 } from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Field, FieldGroup, FieldLabel, FieldDescription, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { SelectField, SelectFieldOption } from '@/components/ui/select-field';
import { Tabs, TabsList, TabsTrigger, TabsCount, TabsContent } from '@/components/ui/tabs';
import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
} from '@/components/ui/table';
import { useWorkspace } from '@/components/common/workspace-context';
import { usePaymentVoucher } from '../hooks/use-payment-voucher';
import { canApproveVoucher } from '../lib/workflow-view';
import {
  seedPurchaseReview,
  purchaseDescription,
  purchaseReviewIssues,
  purchaseReviewKey,
  purchaseReviewTotal,
} from '../lib/purchase';
import type { PurchaseReviewIssue } from '../lib/purchase';
import { currencyOf, pvMoney, roundAmount, fractionDigits } from '../lib/currency';
import { savePurchaseReview, retryPurchase } from '../services/payment-voucher-api';
import { PurchaseMasterPicker } from './purchase-master-picker';
import { PurchaseSyncBadge } from './purchase-sync-badge';
import type { Voucher } from '../types';
import type { PurchaseLine, PurchaseMaster, PurchaseMasterKind } from '../purchase-types';

export function PurchaseReviewPanel({
  voucher,
  onDirtyChange,
}: {
  voucher: Voucher;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { directory, companies, mutate, saving } = usePaymentVoucher();
  const { canAccess } = useWorkspace();
  const company = companies.find((item) => item.id === voucher.companyId);
  const [review, setReview] = useState(() => seedPurchaseReview(voucher, company?.name ?? ''));
  const [masters, setMasters] = useState<Record<string, PurchaseMaster>>(
    voucher.purchaseReview?.masters ?? {},
  );
  const [vendor, setVendor] = useState(voucher.purchaseReview?.vendorName ?? '');
  const [customDescription, setCustomDescription] = useState(
    !!voucher.purchaseReview?.description || !!voucher.purchaseHeader?.description,
  );
  const [picker, setPicker] = useState<{ kind: PurchaseMasterKind; rowId?: string } | null>(null);
  const [savedKey, setSavedKey] = useState(() =>
    voucher.purchaseReview
      ? purchaseReviewKey(seedPurchaseReview(voucher, company?.name ?? ''))
      : null,
  );
  const [error, setError] = useState('');
  const [validationAttempt, setValidationAttempt] = useState(0);
  const validationSummary = useRef<HTMLDivElement>(null);
  const issues = validationAttempt ? purchaseReviewIssues(voucher, review, masters) : [];
  useEffect(() => {
    if (validationAttempt) validationSummary.current?.focus();
  }, [validationAttempt]);
  function issueFor(field: PurchaseReviewIssue['field'], rowId?: string) {
    return issues.find((issue) => issue.field === field && issue.rowId === rowId);
  }
  function issueId(field: PurchaseReviewIssue['field'], rowId?: string) {
    return `purchase-error-${encodeURIComponent(rowId ?? 'header')}-${field}`;
  }
  function validationProps(field: PurchaseReviewIssue['field'], rowId?: string) {
    return {
      'aria-invalid': !!issueFor(field, rowId),
      'aria-describedby': issueFor(field, rowId) ? issueId(field, rowId) : undefined,
    };
  }
  function fieldError(field: PurchaseReviewIssue['field'], rowId?: string) {
    const issue = issueFor(field, rowId);
    return issue ? <FieldError id={issueId(field, rowId)}>{issue.message}</FieldError> : null;
  }
  const checker = directory.find(
    (person) => person.role === 'checker' && person.companyIds.includes(voucher.companyId),
  );
  const locked = ['queued', 'processing', 'uncertain', 'synced'].includes(
    voucher.purchaseSync?.status ?? '',
  );
  const editable =
    !!checker &&
    canAccess('pvApprovals') &&
    !locked &&
    ((voucher.status === 'checker' && canApproveVoucher(voucher, checker)) ||
      voucher.status === 'ready');
  const retryable =
    !!checker &&
    canAccess('pvApprovals') &&
    voucher.status === 'ready' &&
    !['queued', 'processing', 'synced'].includes(voucher.purchaseSync?.status ?? '');
  const canEditLines = editable && voucher.status === 'checker';
  const rows = review.lines.map((line) => ({
    id: line.rowId,
    description: line.description ?? '',
    amount: line.amount ?? 0,
  }));
  const currency = currencyOf(voucher);
  const description = customDescription
    ? review.description
    : purchaseDescription(
        company?.name ?? '',
        rows
          .filter((row) => review.lines.find((line) => line.rowId === row.id)?.kind === 'item')
          .map((row) => masters[row.id]?.name ?? row.description),
        vendor || voucher.vendor,
      );
  const currentKey = purchaseReviewKey({ ...review, description });
  const dirty = savedKey !== currentKey;
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  function change<K extends keyof typeof review>(key: K, value: (typeof review)[K]) {
    setReview((current) => ({ ...current, [key]: value }));
    setError('');
  }
  function changeLine(rowId: string, value: Partial<PurchaseLine>) {
    change(
      'lines',
      review.lines.map((line) => {
        if (line.rowId !== rowId) return line;
        const next = { ...line, ...value };
        if (
          next.kind === 'item' &&
          (value.quantity !== undefined ||
            value.unitPrice !== undefined ||
            value.discount !== undefined ||
            value.kind !== undefined)
        )
          next.amount = roundAmount(next.quantity * next.unitPrice - next.discount, currency);
        return next;
      }),
    );
  }
  function addLine(kind: 'item' | 'expense') {
    const rowId = crypto.randomUUID();
    const line: PurchaseLine = {
      rowId,
      kind,
      description: '',
      amount: 0,
      masterId: '',
      quantity: kind === 'item' ? 1 : 0,
      unitPrice: 0,
      unitName: '',
      discount: 0,
    };
    const expenseIndex =
      kind === 'item' ? review.lines.findIndex((line) => line.kind === 'expense') : -1;
    change(
      'lines',
      expenseIndex < 0
        ? [...review.lines, line]
        : [...review.lines.slice(0, expenseIndex), line, ...review.lines.slice(expenseIndex)],
    );
    setPicker({ kind: kind === 'item' ? 'item' : 'glaccount', rowId });
  }
  function removeLine(rowId: string) {
    change(
      'lines',
      review.lines.filter((line) => line.rowId !== rowId),
    );
    setMasters((current) =>
      Object.fromEntries(Object.entries(current).filter(([id]) => id !== rowId)),
    );
  }
  function choose(master: PurchaseMaster) {
    if (!picker) return;
    if (picker.kind === 'vendor') {
      change('vendorId', master.id);
      setVendor(master.name);
    } else if (picker.kind === 'payment-term') change('paymentTerm', master.name);
    else if (picker.rowId) {
      const rowId = picker.rowId;
      const oldLine = review.lines.find((line) => line.rowId === rowId);
      const oldUnit = oldLine?.unitName;
      const units = master.units?.length ? master.units : [master.unitName ?? ''];
      setMasters((current) => ({ ...current, [rowId]: master }));
      changeLine(rowId, {
        masterId: master.id,
        description: oldLine?.description || master.name,
        ...(picker.kind === 'item'
          ? {
              quantity: oldLine?.quantity || 1,
              unitName:
                units.find((unit) => unit.toLocaleLowerCase() === oldUnit?.toLocaleLowerCase()) ??
                master.unitName ??
                '',
            }
          : {}),
      });
    }
    setPicker(null);
  }
  async function save() {
    if (!dirty || saving) return;
    setError('');
    setValidationAttempt((attempt) => attempt + 1);
    if (purchaseReviewIssues(voucher, review, masters).length) return;
    try {
      await mutate(() =>
        savePurchaseReview(voucher.id, {
          commandId: crypto.randomUUID(),
          version: voucher.version,
          expectedRevision: voucher.purchaseRevision ?? 0,
          review: { ...review, description },
        }),
      );
      setSavedKey(currentKey);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Pemeriksaan belum tersimpan.');
    }
  }
  async function retry() {
    setError('');
    try {
      await mutate(() =>
        retryPurchase(voucher.id, { commandId: crypto.randomUUID(), version: voucher.version }),
      );
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Pengiriman belum dapat dimulai.');
    }
  }
  return (
    <>
      <Card aria-label="Pemeriksaan Faktur Pembelian Accurate">
        <CardHeader className="flex-wrap gap-3">
          <div>
            <CardTitle>Faktur Pembelian Accurate</CardTitle>
            <CardDescription>
              Satu PV dicatat sebagai satu faktur. Checked by memeriksa pemasok, barang, dan akun
              biaya sebelum dikirim.
            </CardDescription>
          </div>
          <PurchaseSyncBadge sync={voucher.purchaseSync} />
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {!!issues.length && (
            <Alert
              variant="destructive"
              ref={validationSummary}
              tabIndex={-1}
              aria-label="Data Faktur Pembelian belum lengkap"
            >
              <AlertTitle>Periksa data Faktur Pembelian</AlertTitle>
              <AlertDescription className="block">
                Lengkapi kolom yang ditandai sebelum menyimpan pemeriksaan.
                <ul className="mb-0 mt-2 list-disc space-y-1 pl-5">
                  {issues.map((issue) => (
                    <li key={`${issue.field}:${issue.rowId ?? 'header'}:${issue.message}`}>
                      {issue.message}
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}
          {(error || voucher.purchaseSync?.error) && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{error || voucher.purchaseSync?.error}</AlertDescription>
            </Alert>
          )}
          {voucher.purchaseSync?.status === 'synced' && (
            <Alert variant="success">
              <AlertDescription>
                Faktur {voucher.purchaseSync.accurateNumber} sudah tercatat di Accurate. PV dapat
                diajukan dalam PV List.
              </AlertDescription>
            </Alert>
          )}
          {editable && !voucher.purchaseReview && (
            <Alert variant="info">
              <AlertDescription>
                Lengkapi pilihan master Accurate dan periksa kuantitas, satuan, harga serta diskon.
                Data yang belum terbaca perlu dilengkapi sebelum menyimpan pemeriksaan.
              </AlertDescription>
            </Alert>
          )}
          <FieldGroup className="grid gap-5 md:grid-cols-2">
            <Field data-invalid={!!issueFor('vendorId')}>
              <FieldLabel htmlFor="purchase-vendor">Pemasok Accurate</FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="purchase-vendor"
                  value={vendor}
                  readOnly
                  aria-required
                  {...validationProps('vendorId')}
                  placeholder="Dipilih oleh Checked by"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Pilih pemasok Accurate"
                  {...validationProps('vendorId')}
                  disabled={!editable || saving}
                  onClick={() => setPicker({ kind: 'vendor' })}
                >
                  <Search />
                </Button>
              </div>
              <FieldDescription>Vendor pada invoice: {voucher.vendor}</FieldDescription>
              {fieldError('vendorId')}
            </Field>
            <Field data-invalid={!!issueFor('formNumber')}>
              <FieldLabel htmlFor="purchase-number">No. Form</FieldLabel>
              <Input
                id="purchase-number"
                aria-required
                {...validationProps('formNumber')}
                value={review.formNumber}
                maxLength={160}
                disabled={!editable || saving}
                onChange={(event) => change('formNumber', event.target.value)}
              />
              <FieldDescription>
                Wajib diisi manual oleh Admin pengaju atau Checked by.
              </FieldDescription>
              {fieldError('formNumber')}
            </Field>
            <Field data-invalid={!!issueFor('date')}>
              <FieldLabel htmlFor="purchase-date">Tanggal invoice</FieldLabel>
              <Input
                id="purchase-date"
                type="date"
                aria-required
                {...validationProps('date')}
                value={review.date}
                disabled={!editable || saving || voucher.status !== 'checker'}
                onChange={(event) => change('date', event.target.value)}
              />
              {fieldError('date')}
            </Field>
            <Field data-invalid={!!issueFor('invoiceNumber')}>
              <FieldLabel htmlFor="purchase-bill">No. Faktur pemasok</FieldLabel>
              <Input
                id="purchase-bill"
                aria-required
                {...validationProps('invoiceNumber')}
                value={review.invoiceNumber}
                maxLength={160}
                disabled={!editable || saving || voucher.status !== 'checker'}
                onChange={(event) => change('invoiceNumber', event.target.value)}
              />
              {fieldError('invoiceNumber')}
            </Field>
            <Field>
              <FieldLabel htmlFor="purchase-term">Syarat pembayaran</FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="purchase-term"
                  value={review.paymentTerm}
                  readOnly
                  {...validationProps('paymentTerm')}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Pilih syarat pembayaran Accurate"
                  disabled={!editable || saving}
                  onClick={() => setPicker({ kind: 'payment-term' })}
                >
                  <Search />
                </Button>
              </div>
              {fieldError('paymentTerm')}
            </Field>
            <Field>
              <FieldLabel>Cabang dan mata uang</FieldLabel>
              <p className="m-0 text-sm">
                {company?.name} / {currency}
              </p>
              <FieldDescription>
                Cabang mengikuti tujuan Accurate untuk PT ini di Settings.
              </FieldDescription>
            </Field>
            {currency !== 'IDR' && (
              <Field>
                <FieldLabel htmlFor="purchase-rate">Kurs transaksi</FieldLabel>
                <CurrencyInput
                  id="purchase-rate"
                  {...validationProps('rate')}
                  prefix=""
                  showPrefix={false}
                  fractionDigits={6}
                  value={review.rate === undefined ? '' : String(review.rate)}
                  onValueChange={(value) => change('rate', value ? Number(value) : undefined)}
                  disabled={!editable || saving}
                />
                {fieldError('rate')}
              </Field>
            )}
            <Field className="md:col-span-2">
              <FieldLabel htmlFor="purchase-description">Keterangan</FieldLabel>
              <Textarea
                id="purchase-description"
                value={description}
                maxLength={1000}
                disabled={!editable || saving}
                onChange={(event) => {
                  setCustomDescription(true);
                  change('description', event.target.value);
                }}
              />
            </Field>
          </FieldGroup>
          <Tabs defaultValue="item">
            <TabsList>
              <TabsTrigger value="item">
                Barang &amp; Jasa{' '}
                <TabsCount>{review.lines.filter((line) => line.kind === 'item').length}</TabsCount>
              </TabsTrigger>
              <TabsTrigger value="expense">
                Biaya Lainnya{' '}
                <TabsCount>
                  {review.lines.filter((line) => line.kind === 'expense').length}
                </TabsCount>
              </TabsTrigger>
            </TabsList>
            {(['item', 'expense'] as const).map((kind) => (
              <TabsContent value={kind} key={kind}>
                {canEditLines && (
                  <div className="mb-3 flex justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={saving || review.lines.length >= 200}
                      onClick={() => addLine(kind)}
                    >
                      <Plus data-icon="inline-start" />
                      {kind === 'item' ? 'Tambah barang/jasa' : 'Tambah biaya'}
                    </Button>
                  </div>
                )}
                <div className="intgrte-scrollbar overflow-auto rounded-xl border border-border">
                  <Table
                    aria-label={
                      kind === 'item' ? 'Barang Faktur Pembelian' : 'Biaya Faktur Pembelian'
                    }
                    className={kind === 'item' ? 'min-w-[920px]' : 'min-w-[560px]'}
                  >
                    <TableHeader>
                      <TableRow>
                        <TableHead>Deskripsi PV / Pilihan Accurate</TableHead>
                        {kind === 'item' && (
                          <>
                            <TableHead>Kuantitas</TableHead>
                            <TableHead>Satuan</TableHead>
                            <TableHead>Harga</TableHead>
                            <TableHead>Diskon</TableHead>
                          </>
                        )}
                        <TableHead className="text-right">Nominal</TableHead>
                        {canEditLines && (
                          <TableHead>
                            <span className="sr-only">Aksi</span>
                          </TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {review.lines
                        .filter((line) => line.kind === kind)
                        .map((line) => {
                          const row = rows.find((row) => row.id === line.rowId);
                          if (!row) return null;
                          return (
                            <TableRow key={line.rowId}>
                              <TableCell className="min-w-72">
                                {canEditLines ? (
                                  <Input
                                    aria-label={`Deskripsi ${kind === 'item' ? 'barang/jasa' : 'biaya'} ${row.description || 'baru'}`}
                                    className="mb-2"
                                    value={line.description ?? ''}
                                    maxLength={1000}
                                    disabled={saving}
                                    {...validationProps('description', line.rowId)}
                                    placeholder={
                                      kind === 'item' ? 'Deskripsi barang/jasa' : 'Deskripsi biaya'
                                    }
                                    onChange={(event) =>
                                      changeLine(line.rowId, { description: event.target.value })
                                    }
                                  />
                                ) : (
                                  <p className="mb-2 mt-0 text-sm">{row.description}</p>
                                )}
                                {fieldError('description', line.rowId)}
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs text-muted-foreground">
                                    {masters[line.rowId]
                                      ? `${masters[line.rowId].code} / ${masters[line.rowId].name}`
                                      : kind === 'item'
                                        ? 'Pilih barang/jasa Accurate'
                                        : 'Pilih akun perkiraan Accurate'}
                                  </span>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={!editable || saving}
                                    aria-label={`Pilih ${kind === 'item' ? 'barang' : 'akun'} untuk ${row.description}`}
                                    {...validationProps('masterId', line.rowId)}
                                    onClick={() =>
                                      setPicker({
                                        kind: kind === 'item' ? 'item' : 'glaccount',
                                        rowId: line.rowId,
                                      })
                                    }
                                  >
                                    Pilih
                                  </Button>
                                </div>
                                {fieldError('masterId', line.rowId)}
                                {canEditLines && (
                                  <SelectField
                                    aria-label={`Jenis baris ${row.description}`}
                                    value={line.kind}
                                    onValueChange={(value) => {
                                      const selectedKind = value === 'expense' ? 'expense' : 'item';
                                      changeLine(line.rowId, {
                                        kind: selectedKind,
                                        masterId: '',
                                        quantity: selectedKind === 'item' ? line.quantity || 1 : 0,
                                        unitPrice:
                                          selectedKind === 'item'
                                            ? Math.max(0, line.amount ?? 0) / (line.quantity || 1)
                                            : 0,
                                        discount: 0,
                                      });
                                      setMasters((current) =>
                                        Object.fromEntries(
                                          Object.entries(current).filter(
                                            ([id]) => id !== line.rowId,
                                          ),
                                        ),
                                      );
                                    }}
                                  >
                                    <SelectFieldOption value="item">
                                      Barang &amp; Jasa
                                    </SelectFieldOption>
                                    <SelectFieldOption value="expense">
                                      Biaya Lainnya
                                    </SelectFieldOption>
                                  </SelectField>
                                )}
                              </TableCell>
                              {kind === 'item' && (
                                <>
                                  <TableCell>
                                    <Input
                                      aria-label={`Kuantitas ${row.description}`}
                                      aria-required
                                      {...validationProps('quantity', line.rowId)}
                                      type="number"
                                      min={0}
                                      step="any"
                                      value={line.quantity || ''}
                                      disabled={!canEditLines || saving}
                                      onChange={(event) =>
                                        changeLine(line.rowId, {
                                          quantity: Number(event.target.value),
                                        })
                                      }
                                    />
                                    {fieldError('quantity', line.rowId)}
                                  </TableCell>
                                  <TableCell>
                                    <SelectField
                                      aria-label={`Satuan ${row.description}`}
                                      {...validationProps('unitName', line.rowId)}
                                      value={line.unitName}
                                      disabled={!editable || saving || !masters[line.rowId]}
                                      onValueChange={(value) =>
                                        changeLine(line.rowId, { unitName: value })
                                      }
                                    >
                                      <SelectFieldOption value="">
                                        {masters[line.rowId]?.itemType === 'SERVICE' &&
                                        !masters[line.rowId]?.unitName
                                          ? 'Tanpa satuan (jasa)'
                                          : 'Pilih satuan'}
                                      </SelectFieldOption>
                                      {(
                                        masters[line.rowId]?.units ?? [
                                          masters[line.rowId]?.unitName ?? line.unitName,
                                        ]
                                      )
                                        .filter((unit): unit is string => !!unit)
                                        .map((unit) => (
                                          <SelectFieldOption key={unit} value={unit}>
                                            {unit}
                                          </SelectFieldOption>
                                        ))}
                                    </SelectField>
                                    {fieldError('unitName', line.rowId)}
                                  </TableCell>
                                  <TableCell>
                                    <CurrencyInput
                                      aria-label={`Harga ${row.description}`}
                                      {...validationProps('unitPrice', line.rowId)}
                                      value={String(line.unitPrice)}
                                      fractionDigits={6}
                                      prefix={currency}
                                      disabled={!canEditLines || saving}
                                      onValueChange={(value) =>
                                        changeLine(line.rowId, { unitPrice: Number(value) })
                                      }
                                    />
                                    {fieldError('unitPrice', line.rowId)}
                                  </TableCell>
                                  <TableCell>
                                    <CurrencyInput
                                      aria-label={`Diskon ${row.description}`}
                                      {...validationProps('discount', line.rowId)}
                                      value={String(line.discount)}
                                      fractionDigits={6}
                                      prefix={currency}
                                      disabled={!canEditLines || saving}
                                      onValueChange={(value) =>
                                        changeLine(line.rowId, { discount: Number(value) })
                                      }
                                    />
                                    {fieldError('discount', line.rowId)}
                                  </TableCell>
                                </>
                              )}
                              <TableCell className="min-w-40 whitespace-nowrap text-right font-medium">
                                {kind === 'expense' && canEditLines ? (
                                  <CurrencyInput
                                    aria-label={`Nominal ${row.description || 'biaya baru'}`}
                                    value={String(line.amount ?? 0)}
                                    min={-2147483647}
                                    prefix={currency}
                                    fractionDigits={fractionDigits(currency)}
                                    disabled={saving}
                                    {...validationProps('amount', line.rowId)}
                                    onValueChange={(value) =>
                                      changeLine(line.rowId, { amount: Number(value) })
                                    }
                                  />
                                ) : (
                                  pvMoney(row.amount ?? 0, currency)
                                )}
                                {fieldError('amount', line.rowId)}
                              </TableCell>
                              {canEditLines && (
                                <TableCell>
                                  <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    disabled={saving}
                                    aria-label={`Hapus ${row.description || (kind === 'item' ? 'barang/jasa baru' : 'biaya baru')}`}
                                    onClick={() => removeLine(line.rowId)}
                                  >
                                    <Trash2 className="text-destructive" />
                                  </Button>
                                </TableCell>
                              )}
                            </TableRow>
                          );
                        })}
                      {!review.lines.some((line) => line.kind === kind) && (
                        <TableRow>
                          <TableCell
                            colSpan={(kind === 'item' ? 6 : 2) + (canEditLines ? 1 : 0)}
                            className="py-8 text-center text-muted-foreground"
                          >
                            {kind === 'expense'
                              ? 'Tidak ada biaya/pajak tambahan pada PV ini.'
                              : 'Tidak ada baris barang/jasa.'}
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
            ))}
          </Tabs>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="text-sm text-muted-foreground">
              <span>Total Faktur Pembelian</span>
              {canEditLines && (
                <p className="mb-0 mt-1 text-xs">
                  Rincian dan total PV ikut diperbarui saat pemeriksaan disimpan.
                </p>
              )}
            </div>
            <strong className="text-lg tabular-nums">
              {pvMoney(purchaseReviewTotal(voucher, review), currency)}
            </strong>
          </div>
        </CardContent>
        <CardFooter className="flex flex-wrap justify-end gap-3">
          {editable && (
            <Button type="button" disabled={saving || !dirty} onClick={() => void save()}>
              <Save data-icon="inline-start" />
              Simpan pemeriksaan
            </Button>
          )}
          {retryable && (
            <Button
              type="button"
              variant="outline"
              disabled={saving || dirty || !voucher.purchaseReview}
              onClick={() => void retry()}
            >
              <RefreshCw data-icon="inline-start" />
              {voucher.purchaseSync?.status === 'uncertain'
                ? 'Periksa ulang sinkronisasi'
                : 'Kirim ke Accurate'}
            </Button>
          )}
        </CardFooter>
      </Card>
      {picker && (
        <PurchaseMasterPicker
          key={`${picker.kind}:${picker.rowId ?? ''}`}
          companyId={voucher.companyId}
          kind={picker.kind}
          initialSearch={
            picker.kind === 'vendor'
              ? voucher.vendor.slice(0, 100)
              : picker.kind === 'payment-term'
                ? review.paymentTerm
                : ''
          }
          onClose={() => setPicker(null)}
          onSelect={choose}
        />
      )}
    </>
  );
}
