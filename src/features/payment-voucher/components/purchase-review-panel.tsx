'use client';
import { useEffect, useRef, useState } from 'react';
import { Save, RefreshCw, Plus } from 'lucide-react';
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
import { currencyOf, currencyPrefix, pvMoney, roundAmount } from '../lib/currency';
import { savePurchaseReview, retryPurchase } from '../services/payment-voucher-api';
import { PurchaseReviewLine } from './purchase-review-line';
import { PurchaseMasterButton, PurchaseMasterPicker } from './purchase-master-picker';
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
  const [activeKind, setActiveKind] = useState<PurchaseLine['kind']>('item');
  const [error, setError] = useState('');
  const [validationAttempt, setValidationAttempt] = useState(0);
  const validationSummary = useRef<HTMLDivElement>(null);
  const issues = validationAttempt ? purchaseReviewIssues(voucher, review, masters) : [];
  useEffect(() => {
    if (validationAttempt) validationSummary.current?.focus();
  }, [validationAttempt]);
  function issueFor(field: PurchaseReviewIssue['field']) {
    return issues.find((issue) => issue.field === field && !issue.rowId);
  }
  function validationProps(field: PurchaseReviewIssue['field']) {
    return {
      'aria-invalid': !!issueFor(field),
      'aria-describedby': issueFor(field) ? `purchase-error-${field}` : undefined,
    };
  }
  function fieldError(field: PurchaseReviewIssue['field']) {
    const issue = issueFor(field);
    return issue ? <FieldError id={`purchase-error-${field}`}>{issue.message}</FieldError> : null;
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
  const activeLines = review.lines.filter((line) => line.kind === activeKind);
  const currency = currencyOf(voucher);
  const prefix = currencyPrefix(currency);
  const description = customDescription
    ? review.description
    : purchaseDescription(
        company?.name ?? '',
        review.lines
          .filter((line) => line.kind === 'item')
          .map((line) => masters[line.rowId]?.name ?? line.description ?? ''),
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
  function changeKind(line: PurchaseLine, kind: PurchaseLine['kind']) {
    if (kind === line.kind) return;
    changeLine(line.rowId, {
      kind,
      masterId: '',
      quantity: kind === 'item' ? line.quantity || 1 : 0,
      unitPrice: kind === 'item' ? Math.max(0, line.amount ?? 0) / (line.quantity || 1) : 0,
      discount: 0,
    });
    clearMaster(line.rowId);
    setActiveKind(kind);
  }
  function addLine(kind: PurchaseLine['kind'], master: PurchaseMaster) {
    const rowId = crypto.randomUUID();
    const line: PurchaseLine = {
      rowId,
      kind,
      description: master.name,
      amount: 0,
      masterId: master.id,
      quantity: kind === 'item' ? 1 : 0,
      unitPrice: 0,
      unitName: master.unitName ?? '',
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
    setMasters((current) => ({ ...current, [rowId]: master }));
  }
  function removeLine(rowId: string) {
    change(
      'lines',
      review.lines.filter((line) => line.rowId !== rowId),
    );
    clearMaster(rowId);
  }
  function clearMaster(rowId: string) {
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
    else if (!picker.rowId) addLine(picker.kind === 'item' ? 'item' : 'expense', master);
    else {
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
        <CardContent className="flex min-w-0 flex-col gap-6 [overflow-wrap:anywhere]">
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
              <PurchaseMasterButton
                id="purchase-vendor"
                name={vendor}
                placeholder="Pilih pemasok"
                aria-label="Pilih pemasok Accurate"
                {...validationProps('vendorId')}
                disabled={!editable || saving}
                onClick={() => setPicker({ kind: 'vendor' })}
              />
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
              <PurchaseMasterButton
                id="purchase-term"
                name={review.paymentTerm}
                placeholder="Pilih syarat pembayaran"
                aria-label="Pilih syarat pembayaran Accurate"
                {...validationProps('paymentTerm')}
                disabled={!editable || saving}
                onClick={() => setPicker({ kind: 'payment-term' })}
              />
              {fieldError('paymentTerm')}
            </Field>
            <Field>
              <FieldLabel>Cabang dan mata uang</FieldLabel>
              <p className="m-0 text-sm">
                {company?.name} / {prefix}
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
          <Tabs
            className="@container min-w-0 gap-3"
            value={activeKind}
            onValueChange={(value) => setActiveKind(value === 'expense' ? 'expense' : 'item')}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <TabsList
                variant="pill"
                aria-label="Rincian faktur pembelian"
                className="w-full max-w-full justify-start overflow-x-auto [--hover-radius:--spacing(5)] group-data-horizontal/tabs:h-10 @lg:w-fit"
              >
                {(['item', 'expense'] as const).map((kind) => (
                  <TabsTrigger
                    key={kind}
                    value={kind}
                    className="flex-auto group-data-[variant=pill]/tabs-list:px-4 @max-[19rem]:group-data-[variant=pill]/tabs-list:gap-1 @max-[19rem]:group-data-[variant=pill]/tabs-list:px-1 @max-[19rem]:group-data-[variant=pill]/tabs-list:text-xs"
                  >
                    {kind === 'item' ? 'Barang & Jasa' : 'Biaya Lainnya'}
                    <TabsCount>
                      {review.lines.filter((line) => line.kind === kind).length}
                    </TabsCount>
                  </TabsTrigger>
                ))}
              </TabsList>
              {canEditLines && (
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full @lg:w-auto"
                  disabled={saving || review.lines.length >= 200}
                  onClick={() => setPicker({ kind: activeKind === 'item' ? 'item' : 'glaccount' })}
                >
                  <Plus data-icon="inline-start" />
                  {activeKind === 'item' ? 'Tambah barang/jasa' : 'Tambah biaya'}
                </Button>
              )}
            </div>
            {(['item', 'expense'] as const).map((kind) => (
              <TabsContent key={kind} value={kind}>
                {activeLines.length ? (
                  <ol
                    aria-label={
                      kind === 'item' ? 'Barang Faktur Pembelian' : 'Biaya Faktur Pembelian'
                    }
                    className="m-0 grid list-none grid-cols-1 gap-4 p-0"
                  >
                    {activeLines.map((line, index) => (
                      <PurchaseReviewLine
                        key={line.rowId}
                        number={index + 1}
                        line={line}
                        master={masters[line.rowId]}
                        currency={currency}
                        editable={editable && !saving}
                        canEditLines={canEditLines}
                        issues={issues.filter((issue) => issue.rowId === line.rowId)}
                        onChange={(patch) => changeLine(line.rowId, patch)}
                        onChangeKind={(next) => changeKind(line, next)}
                        onPick={() =>
                          setPicker({
                            kind: kind === 'item' ? 'item' : 'glaccount',
                            rowId: line.rowId,
                          })
                        }
                        onRemove={() => removeLine(line.rowId)}
                      />
                    ))}
                  </ol>
                ) : (
                  <p className="m-0 rounded-lg border border-dashed border-border p-6 text-center text-muted-foreground">
                    {kind === 'expense'
                      ? 'Tidak ada biaya/pajak tambahan pada PV ini.'
                      : 'Tidak ada baris barang/jasa.'}
                  </p>
                )}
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
          selectedValue={
            picker.kind === 'vendor'
              ? review.vendorId
              : picker.kind === 'payment-term'
                ? review.paymentTerm
                : picker.rowId && masters[picker.rowId]?.id
          }
          lineDescription={review.lines.find((line) => line.rowId === picker.rowId)?.description}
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
