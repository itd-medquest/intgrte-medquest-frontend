'use client';

import { invoiceKey, useNotificationState } from './notification-provider';
import { useEffect, useState } from 'react';
import { SelectField, SelectFieldOption } from '@/components/ui/select-field';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import {
  ArrowUpRight,
  Bell,
  RefreshCw,
  Search,
  FileText,
  CircleAlert,
  CircleCheck,
  Clock3,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { ImportPagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import type { Invoice } from '@/features/easyrecap/invoices/types';
import { dateTime } from '@/lib/format';
import { useNotifications } from '../hooks/use-notifications';
import { notificationStatus } from '../utils/notification-status';

export function NotificationsView({
  actorId,
  onInvoice,
}: {
  actorId: string;
  onInvoice: (invoice: Invoice) => void;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const filtered = !!(search.trim() || status);
  const { data, error, busy, refresh } = useNotifications(
    actorId,
    page,
    pageSize,
    search.trim(),
    status,
  );
  const {
    read: { markRead },
  } = useNotificationState();
  useEffect(() => {
    if (data) markRead(data.rows.map(invoiceKey));
  }, [data, markRead]);
  useEffect(() => {
    if (data && data.page === page && data.pageSize === pageSize && !error) {
      const last = Math.max(1, Math.ceil(data.total / pageSize));
      if (page > last) setPage(last);
    }
  }, [data, page, pageSize, error]);
  return (
    <Card className="@container min-w-0">
      <CardHeader className="flex-wrap gap-3">
        <div className="flex-1 min-w-0">
          <CardTitle className="flex flex-wrap items-center gap-2">
            Notifikasi invoice
            {data && <Badge variant="secondary">{data.total}</Badge>}
          </CardTitle>
          <CardDescription>Aktivitas invoice dalam 12 bulan terakhir.</CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          aria-label="Muat ulang"
          disabled={busy}
          onClick={() => void refresh()}
        >
          <RefreshCw data-icon="inline-start" className={busy ? 'motion-safe:animate-spin' : ''} />
          <span className="hidden @sm:inline">Muat ulang</span>
        </Button>
        <div className="grid w-full grid-cols-1 @xl:grid-cols-[minmax(0,1fr)_14rem] gap-3">
          <InputGroup>
            <InputGroupInput
              type="search"
              maxLength={100}
              aria-label="Cari invoice atau pelanggan"
              placeholder="Cari invoice atau pelanggan"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <InputGroupAddon>
              <Search aria-hidden="true" />
            </InputGroupAddon>
          </InputGroup>
          <SelectField
            className="w-full"
            value={status}
            aria-label="Status invoice"
            onValueChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          >
            <SelectFieldOption value="">Semua status</SelectFieldOption>
            {[
              'NEEDS_REVIEW',
              'FAILED',
              'PENDING',
              'PROCESSING',
              'SYNCED',
              'LOCAL_ONLY',
              'LOCAL_ONLY_CONSULTATION',
            ].map((value) => (
              <SelectFieldOption key={value} value={value}>
                {value === 'LOCAL_ONLY_CONSULTATION'
                  ? 'Konsultasi lokal'
                  : value === 'LOCAL_ONLY'
                    ? 'Invoice lokal'
                    : notificationStatus(value).label}
              </SelectFieldOption>
            ))}
          </SelectField>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 px-0 pb-0" aria-busy={busy}>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {!data && !error ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Memuat notifikasi">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : data?.rows.length ? (
          <ul className="m-0 list-none divide-y divide-border border-t border-border p-0">
            {data.rows.map((invoice) => {
              const state = notificationStatus(invoice.syncStatus);
              const Icon = state.attention
                ? CircleAlert
                : state.variant === 'success'
                  ? CircleCheck
                  : state.variant === 'info'
                    ? Clock3
                    : FileText;
              return (
                <li
                  key={invoice.id}
                  className="grid min-w-0 items-center gap-3 px-5 py-4 transition-colors hover:bg-muted/50 focus-within:bg-muted/50 motion-reduce:transition-none @4xl:grid-cols-[minmax(12rem,1fr)_minmax(14rem,1.6fr)_auto] @4xl:gap-6"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                      <FileText aria-hidden="true" className="size-5" />
                    </span>
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                      <strong className="text-sm font-semibold">{invoice.number}</strong>
                      <p className="mt-1 text-xs text-muted-foreground">{invoice.customer}</p>
                    </div>
                  </div>
                  <div className="flex min-w-0 flex-col items-start gap-1.5">
                    <Badge variant={state.variant}>
                      <Icon aria-hidden="true" />
                      {state.label}
                    </Badge>
                    {(invoice.error || invoice.exception || state.attention) && (
                      <p className="m-0 text-xs leading-relaxed [overflow-wrap:anywhere]">
                        {invoice.error || invoice.exception || state.description}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 @4xl:flex-col @4xl:items-end">
                    <time
                      dateTime={invoice.updatedAt}
                      className="text-xs tabular-nums text-muted-foreground"
                    >
                      <span className="sr-only">Diperbarui </span>
                      {dateTime(invoice.updatedAt)} WIB
                    </time>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onInvoice(invoice)}
                      aria-label={`Lihat detail invoice ${invoice.number}`}
                    >
                      Lihat invoice <ArrowUpRight data-icon="inline-end" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          !error && (
            <Empty className="py-12">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Bell />
                </EmptyMedia>
                <EmptyTitle>{filtered ? 'Tidak ada hasil' : 'Belum ada notifikasi'}</EmptyTitle>
                <EmptyDescription>
                  {filtered
                    ? 'Coba nomor invoice, nama pelanggan, atau status lain.'
                    : 'Aktivitas akan muncul setelah invoice tersimpan.'}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )
        )}
      </CardContent>
      {data && (
        <ImportPagination
          page={page}
          pageSize={pageSize}
          onPageSize={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          total={data.total}
          onPage={setPage}
          label="Halaman notifikasi"
          disabled={busy}
        />
      )}
    </Card>
  );
}
