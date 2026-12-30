'use client';

import cards from '../../components/sales-list.module.css';
import { DeleteFailedButton } from '../../components/delete-failed-button';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { receiptHistoryPath, receiptReviewPath } from '../../routes';
import {
  ArrowRight,
  CheckCheck,
  CircleAlert,
  Clock3,
  FilePenLine,
  RefreshCw,
  Search,
  Settings2,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { ImportPagination } from '@/components/ui/pagination';
import { SelectField, SelectFieldOption } from '@/components/ui/select-field';
import { Skeleton } from '@/components/ui/skeleton';
import { SummaryFilterCard } from '@/components/ui/summary-filter-card';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { dateOnly, money } from '@/lib/format';
import type { Branch } from '@/types';
import { useReceiptOverview } from '../hooks/use-receipt-overview';
import { prepareReceipt, removeReceiptSimulation } from '../services/receipts.service';
import { DeleteSimulationButton } from '../../components/delete-simulation-button';
import { useReceiptSync } from '../hooks/use-receipt-sync';
import { ReceiptSyncBadge, ReceiptSyncControls } from './receipt-sync-controls';
import {
  sourceMethodLabels,
  methodLabels,
  statusLabels,
  receiptFilterLabels,
  type ReceiptFilters,
  type ReceiptRow,
  type ReceiptStatusFilter,
} from '../types';
import { ReceiptReview } from './receipt-review';

const statusVariants = {
  TO_REVIEW: 'info',
  DRAFT: 'secondary',
  QUEUED: 'warning',
  SENDING: 'warning',
  SUCCEEDED: 'success',
  NEEDS_REVIEW: 'destructive',
  PARTIAL: 'warning',
} as const;

export function ReceiptsView({
  branches,
  onConfigure,
  canConfigureAccounts = false,
  onInvoice,
}: {
  branches: Branch[];
  onConfigure?: () => void;
  canConfigureAccounts?: boolean;
  onInvoice?: (id: string) => void;
}) {
  const router = useRouter();
  const { receiptId: selected } = useParams<{ receiptId?: string }>();
  const [filters, setFilters] = useState<ReceiptFilters>({
    search: '',
    branch: '',
    status: '',
    from: '',
    to: '',
    page: 1,
    pageSize: 25,
  });
  useEffect(() => {
    const content = document.querySelector<HTMLElement>('main.workspace-content');
    if (content) content.scrollTop = 0;
  }, [selected]);
  const [opening, setOpening] = useState('');
  const [paymentFocusId, setPaymentFocusId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [syncRevision, setSyncRevision] = useState(0);
  const { data, busy, error, load } = useReceiptOverview(filters, !selected, syncRevision);
  const refreshAfterSync = async () => {
    setSyncRevision((previous) => previous + 1);
  };
  const sync = useReceiptSync({ refresh: refreshAfterSync, onError: setActionError });
  const syncing = sync.progress !== null;
  const initialLoading = !data && !error;
  const update = (patch: Partial<ReceiptFilters>) =>
    setFilters((previous) => ({ ...previous, ...patch, page: 1 }));
  async function open(row: ReceiptRow) {
    setOpening(row.sourceKey);
    setActionError('');
    try {
      const draft = row.draft ?? (await prepareReceipt(row.invoiceId, row.sourceKey));
      router.push(receiptReviewPath(draft.id));
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Penerimaan belum dapat dibuka.');
    } finally {
      setOpening('');
    }
  }
  if (selected)
    return (
      <ReceiptReview
        key={selected}
        id={selected}
        onBack={() => {
          router.push(receiptHistoryPath);
        }}
        onConfigure={onConfigure}
        canConfigureAccounts={canConfigureAccounts}
        onInvoice={onInvoice}
        focusPayment={paymentFocusId === selected}
        onPaymentFocused={() => setPaymentFocusId(null)}
        onReceipt={(id, focusPayment) => {
          setPaymentFocusId(focusPayment ? id : null);
          router.push(receiptReviewPath(id));
        }}
      />
    );
  const summaries = [
    {
      label: 'Belum direview',
      status: 'TO_REVIEW',
      value: data?.summary.review,
      icon: FilePenLine,
      hint: 'Pembayaran siap diperiksa',
      tone: 'default',
    },
    {
      label: 'Draft',
      status: 'DRAFT',
      value: data?.summary.draft,
      icon: FilePenLine,
      hint: 'Review tersimpan di intgrte',
      tone: 'default',
    },
    {
      label: 'Sedang diproses',
      status: 'PROCESSING',
      value: data?.summary.processing,
      icon: Clock3,
      hint: 'Antrean dan proses Accurate',
      tone: 'default',
    },
    {
      label: 'Berhasil',
      status: 'SUCCEEDED',
      value: data?.summary.succeeded,
      icon: CheckCheck,
      hint: data?.items.some((row) => row.mode === 'simulation')
        ? 'Selesai sesuai mode penerimaan'
        : 'Terverifikasi di Accurate',
      tone: 'brand',
    },
    {
      label: 'Perlu diperiksa',
      status: 'NEEDS_REVIEW',
      value: data?.summary.attention,
      icon: CircleAlert,
      hint: 'Penerimaan perlu ditinjau',
      tone: 'highlight',
    },
    ...(data?.summary.partial
      ? [
          {
            label: 'Diterima sebagian',
            status: 'PARTIAL',
            value: data.summary.partial,
            icon: Clock3,
            hint: 'Masih ada piutang menunggu dana masuk',
            tone: 'highlight',
          } as const,
        ]
      : []),
  ] as const;
  const hasFilters = !!(
    filters.search ||
    filters.branch ||
    filters.from ||
    filters.to ||
    filters.status
  );
  return (
    <section aria-label="Riwayat Penerimaan Penjualan" className="flex min-w-0 flex-col gap-6">
      <div
        className={
          summaries.length > 5
            ? 'grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6'
            : 'grid grid-cols-2 gap-3 lg:grid-cols-5'
        }
        aria-label="Ringkasan status penerimaan"
      >
        {summaries.map(({ label, value, icon, hint, tone, status }) => (
          <SummaryFilterCard
            key={status}
            label={label}
            value={value}
            icon={icon}
            hint={hint}
            tone={tone}
            className={summaries.length > 5 ? '' : 'last:col-span-2 lg:last:col-span-1'}
            active={filters.status === status}
            loading={initialLoading}
            disabled={!!opening || syncing}
            controls="sales-receipt-history"
            onSelect={() => update({ status: filters.status === status ? '' : status })}
          />
        ))}
      </div>
      <Card id="sales-receipt-history" aria-busy={initialLoading || busy}>
        <CardHeader className="flex-wrap items-start">
          <div className="min-w-0">
            <CardTitle>Riwayat dan review penerimaan</CardTitle>
            <CardDescription>
              {data?.items.some((row) => row.mode === 'simulation')
                ? 'Pembayaran dari faktur aktual dan hasil simulasi.'
                : 'Pembayaran dari invoice yang sudah terverifikasi di Accurate.'}
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            {onConfigure && (
              <Button variant="outline" size="sm" onClick={onConfigure}>
                <Settings2 data-icon="inline-start" />
                Pengaturan akun
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={busy || syncing || !data}
              onClick={() => void sync.check(undefined, filters)}
            >
              <RefreshCw data-icon="inline-start" />
              Sync Accurate
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 pb-5">
          <FieldGroup className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
            <Field>
              <FieldLabel htmlFor="receipt-search">Cari penerimaan</FieldLabel>
              <InputGroup>
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
                <InputGroupInput
                  id="receipt-search"
                  disabled={syncing}
                  maxLength={100}
                  placeholder="Faktur, penerimaan, customer, atau referensi"
                  value={filters.search}
                  onChange={(event) => update({ search: event.target.value })}
                />
              </InputGroup>
            </Field>
            <Field>
              <FieldLabel htmlFor="receipt-branch-filter">Perusahaan</FieldLabel>
              <SelectField
                id="receipt-branch-filter"
                disabled={syncing}
                value={filters.branch}
                onValueChange={(branch) => update({ branch })}
              >
                <SelectFieldOption value="">Semua perusahaan</SelectFieldOption>
                {branches.map((branch) => (
                  <SelectFieldOption key={branch.id} value={branch.id}>
                    {branch.name}
                  </SelectFieldOption>
                ))}
              </SelectField>
            </Field>
            <Field>
              <FieldLabel htmlFor="receipt-period-filter">Periode pembayaran</FieldLabel>
              <DateRangePicker
                id="receipt-period-filter"
                disabled={syncing}
                heading="Periode pembayaran"
                dateFrom={filters.from}
                dateTo={filters.to}
                onChange={(range) => update({ from: range.dateFrom, to: range.dateTo })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="receipt-status-filter">Status penerimaan</FieldLabel>
              <SelectField
                id="receipt-status-filter"
                disabled={syncing}
                value={filters.status}
                onValueChange={(value) => {
                  if (value === '' || value in receiptFilterLabels)
                    update({ status: value as ReceiptStatusFilter | '' });
                }}
              >
                <SelectFieldOption value="">Semua status</SelectFieldOption>
                {Object.entries(receiptFilterLabels).map(([key, label]) => (
                  <SelectFieldOption key={key} value={key}>
                    {label}
                  </SelectFieldOption>
                ))}
              </SelectField>
            </Field>
          </FieldGroup>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Ringkasan mengikuti pencarian, perusahaan, dan periode. Filter status berlaku pada
            riwayat.
          </p>
          {sync.progress && (
            <div role="status" aria-live="polite" className="flex flex-col gap-3">
              <p>
                {sync.progress.total
                  ? `Memeriksa ${sync.progress.done}/${sync.progress.total} penerimaan di Accurate…`
                  : 'Menyiapkan pemeriksaan penerimaan…'}
              </p>
              <Progress
                aria-label="Kemajuan Sync penerimaan"
                value={sync.progress.total ? (sync.progress.done / sync.progress.total) * 100 : 0}
              />
              <Button
                variant="outline"
                size="sm"
                disabled={sync.progress.stopping}
                onClick={sync.cancel}
              >
                {sync.progress.stopping ? 'Menghentikan…' : 'Hentikan Sync'}
              </Button>
            </div>
          )}
          {sync.summary && (
            <Alert role="status">
              <AlertDescription>{sync.summary}</AlertDescription>
            </Alert>
          )}
          {(error || actionError) && (
            <Alert variant="destructive">
              <AlertDescription className="flex-col">
                <p>{actionError || error}</p>
                {error && (
                  <Button variant="outline" size="sm" disabled={busy} onClick={() => void load()}>
                    Coba lagi
                  </Button>
                )}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
        {initialLoading ? (
          <div
            role="status"
            aria-label="Memuat riwayat penerimaan"
            className="flex flex-col gap-3 px-5 pb-5"
          >
            <span className="sr-only">Memuat riwayat penerimaan...</span>
            <Skeleton className="h-16 w-full motion-reduce:animate-none" aria-hidden="true" />
            <Skeleton className="h-16 w-full motion-reduce:animate-none" aria-hidden="true" />
            <Skeleton className="h-16 w-full motion-reduce:animate-none" aria-hidden="true" />
          </div>
        ) : data?.items.length ? (
          <div aria-busy={busy}>
            <Table className={`${cards.list} ${cards.receipts}`} aria-label="Riwayat penerimaan penjualan">
              <TableHeader>
                <TableRow>
                  <TableHead>Faktur / penerimaan</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Tanggal bayar</TableHead>
                  <TableHead>Metode</TableHead>
                  <TableHead className="text-right">Pembayaran pelanggan</TableHead>
                  <TableHead className="text-right">Biaya admin</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((row) => (
                  <TableRow key={`${row.invoiceId}:${row.sourceKey}`}>
                    <TableCell className={cards.heading}>
                      <p className="font-medium">{row.invoiceNumber}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {row.draft
                          ? row.draft.targetNumber || row.draft.number || 'No. Receipt belum diisi'
                          : row.branchName}
                      </p>
                    </TableCell>
                    <TableCell className={`${cards.customer} min-w-40 max-w-60 whitespace-normal break-words`}>
                      {row.customer}
                    </TableCell>
                    <TableCell className={cards.date}>{dateOnly(row.draft?.paymentDate || row.paidAt)}</TableCell>
                    <TableCell className={cards.method}>
                      <p>
                        {row.sourceMethod === 'mixed'
                          ? sourceMethodLabels.mixed
                          : row.draft?.method
                            ? methodLabels[row.draft.method]
                            : (sourceMethodLabels[row.sourceMethod] ?? row.sourceMethod)}
                      </p>
                      {row.draft?.bank && (
                        <p className="mt-1 text-xs text-muted-foreground">{row.draft.bank}</p>
                      )}
                      {row.grouped && (
                        <Badge variant="secondary" className="mt-2">
                          {row.paymentCount} alokasi sumber
                        </Badge>
                      )}
                      {(row.settlement?.paymentCount ?? 0) > 1 && (
                        <Badge variant="secondary" className="mt-2">
                          {row.settlement?.paymentCount} pembayaran
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className={`${cards.value} text-right tabular-nums`} data-label="Pembayaran">
                      {row.gross === null ? '—' : money(row.gross)}
                      {row.settlement &&
                        row.settlement.settled > 0 &&
                        row.settlement.remaining > 0 && (
                          <p className="mt-1 whitespace-normal text-xs text-muted-foreground">
                            Sisa {money(row.settlement.remaining)}
                          </p>
                        )}
                    </TableCell>
                    <TableCell className={`${cards.value} text-right tabular-nums`} data-label="Biaya admin">
                      {row.settlement?.fee !== undefined &&
                      (row.settlement.settled > 0 || row.draft?.mappingId)
                        ? money(row.settlement.fee)
                        : row.draft?.mappingId
                          ? money(row.draft.feeAmount)
                          : '—'}
                    </TableCell>
                    <TableCell className={cards.status}>
                      {row.accurateSync && row.status === 'NEEDS_REVIEW' ? (
                        <ReceiptSyncBadge check={row.accurateSync} />
                      ) : (
                        <>
                          <Badge variant={statusVariants[row.status]}>
                            {row.mode === 'simulation' && row.status === 'SUCCEEDED'
                              ? 'Simulasi selesai'
                              : statusLabels[row.status]}
                          </Badge>
                          {row.accurateSync && (
                            <div className="mt-2">
                              <ReceiptSyncBadge check={row.accurateSync} />
                            </div>
                          )}
                        </>
                      )}
                      {row.mode === 'simulation' && (
                        <Badge variant="info" className="ml-2">
                          Simulasi
                        </Badge>
                      )}
                      {row.error && row.error !== row.accurateSync?.message && (
                        <p className="mt-2 max-w-64 whitespace-normal text-xs text-destructive">
                          {row.error}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className={`${cards.actions} text-right`}>
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={
                            !!opening ||
                            busy ||
                            syncing ||
                            (!row.draft && row.status === 'NEEDS_REVIEW')
                          }
                          onClick={() => void open(row)}
                        >
                          {opening === row.sourceKey
                            ? 'Membuka…'
                            : row.status === 'TO_REVIEW'
                              ? 'Review'
                              : 'Buka'}
                          <ArrowRight data-icon="inline-end" />
                        </Button>
                        <ReceiptSyncControls
                          label={row.draft?.number || row.invoiceNumber}
                          check={row.accurateSync}
                          canSync={!!row.syncTargets?.length}
                          disabled={!!opening || busy || syncing}
                          onSync={() => sync.check(row.syncTargets)}
                          onUpdated={refreshAfterSync}
                          onEdit={(draft) => router.push(receiptReviewPath(draft.id))}
                        />
                        {['NEEDS_REVIEW', 'FAILED'].includes(row.status) && row.draft?.status !== 'SUCCEEDED' && (
                          <DeleteFailedButton
                            target={{ kind: 'receipts', invoiceId: row.invoiceId, mode: row.mode ?? 'live' }}
                            label={row.invoiceNumber}
                            disabled={busy || syncing}
                            onDeleted={async () => { await load(); }}
                          />
                        )}
                        {row.mode === 'simulation' &&
                          row.simulationDeletion?.allowed &&
                          row.simulationDeletion.token && (
                            <DeleteSimulationButton
                              label={row.invoiceNumber}
                              disabled={!!opening || busy || syncing}
                              onDelete={async () => {
                                await removeReceiptSimulation(
                                  row.invoiceId,
                                  row.simulationDeletion!.token!,
                                );
                                setActionError('');
                                await load();
                              }}
                            />
                          )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          data &&
          !busy &&
          !error && (
            <Empty className="py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FilePenLine />
                </EmptyMedia>
                <EmptyTitle>
                  {hasFilters
                    ? 'Tidak ada penerimaan yang sesuai'
                    : 'Belum ada penerimaan untuk direview'}
                </EmptyTitle>
                <EmptyDescription>
                  Gunakan faktur yang berhasil dikirim ke Accurate dan memiliki pembayaran sumber.
                  Coba sesuaikan filter untuk melihat data lain.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                {hasFilters ? (
                  <Button
                    variant="outline"
                    onClick={() => update({ search: '', branch: '', status: '', from: '', to: '' })}
                  >
                    Reset filter
                  </Button>
                ) : (
                  <Button variant="outline" disabled={busy} onClick={() => void load()}>
                    <RefreshCw data-icon="inline-start" />
                    Muat ulang
                  </Button>
                )}
              </EmptyContent>
            </Empty>
          )
        )}
        {data && (
          <ImportPagination
            page={data.page}
            total={data.total}
            pageSize={filters.pageSize}
            label="Riwayat penerimaan"
            disabled={busy || syncing}
            onPage={(page) => setFilters((previous) => ({ ...previous, page }))}
            onPageSize={(pageSize) => update({ pageSize })}
          />
        )}
      </Card>
    </section>
  );
}
