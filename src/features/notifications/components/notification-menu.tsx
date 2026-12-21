'use client';

import { useEffect, useState } from 'react';
import { invoiceKey, useNotificationState } from './notification-provider';
import { ArrowRight, Bell, BellRing, ClipboardCheck, CircleAlert, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import type { Invoice } from '@/features/easyrecap/invoices/types';
import { useNotifications } from '../hooks/use-notifications';
import { notificationStatus } from '../utils/notification-status';

export function NotificationMenu({
  actorId,
  invoices,
  onAll,
  onInvoice,
}: {
  actorId: string;
  invoices: boolean;
  onAll: () => void;
  onInvoice: (invoice: Invoice) => void;
}) {
  const { data, error, busy, refresh } = useNotifications(invoices ? actorId : undefined);
  const {
    pv,
    approvals,
    read: { seen, markRead },
  } = useNotificationState();
  const [isOpen, setOpen] = useState(false);
  const unread = pv.items.filter((item) => !seen.has(item.id)).length;
  useEffect(() => {
    if (isOpen)
      markRead([...pv.items.map((item) => item.id), ...(data?.rows ?? []).map(invoiceKey)]);
  }, [isOpen, markRead, pv.items, data]);
  const count = pv.items.length;
  const attention = data?.rows.some(
    (invoice) => notificationStatus(invoice.syncStatus).attention && !seen.has(invoiceKey(invoice)),
  );
  return (
    <DropdownMenu
      onOpenChange={(open) => {
        setOpen(open);
        if (open) {
          if (invoices) void refresh();
          if (approvals) pv.refresh();
        }
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={
            unread
              ? 'Notifikasi, ' + unread + ' tugas approval baru'
              : attention
                ? 'Notifikasi, ada invoice perlu perhatian'
                : 'Notifikasi'
          }
        >
          <Bell data-icon="inline-start" />
          {unread ? (
            <span
              aria-hidden="true"
              className="absolute -right-0.5 top-0 min-w-4 rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground ring-2 ring-background"
            >
              {unread > 99 ? '99+' : unread}
            </span>
          ) : (
            attention && (
              <span
                aria-hidden="true"
                className="absolute right-2 top-2 size-1.5 rounded-full bg-primary ring-2 ring-background"
              />
            )
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={10}
        className="max-h-[min(80dvh,var(--radix-dropdown-menu-content-available-height))] overflow-y-auto w-96 max-w-[calc(100vw-2rem)] [--hover-inset:--spacing(2)] motion-reduce:animate-none"
        aria-label={invoices ? 'Notifikasi invoice' : 'Notifikasi approval'}
        aria-labelledby={undefined}
      >
        <DropdownMenuLabel className="flex flex-col gap-1 px-3 py-3">
          <span className="text-sm font-medium text-foreground">Notifikasi</span>
          {approvals && (
            <span className="text-xs font-normal text-muted-foreground">
              {count
                ? count + ' tugas menunggu persetujuan Anda'
                : 'Tidak ada tugas approval tertunda.'}
            </span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {approvals && (
          <>
            <DropdownMenuGroup>
              {pv.items.slice(0, 3).map((item) => (
                <DropdownMenuItem key={item.id} onSelect={pv.open} className="gap-3 px-3 py-3">
                  <ClipboardCheck className="text-primary" />
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-xs font-medium break-all">{item.number}</span>
                    <span className="text-xs text-muted-foreground">{item.role}</span>
                  </span>
                </DropdownMenuItem>
              ))}
              {count > 3 && (
                <DropdownMenuItem onSelect={pv.open}>
                  Lihat semua approval <ArrowRight />
                </DropdownMenuItem>
              )}
              {pv.error && <p className="px-3 py-2 text-xs text-muted-foreground">{pv.error}</p>}
              {pv.canEnable && !pv.active && (
                <DropdownMenuItem
                  disabled={pv.busy}
                  onSelect={() => void pv.toggle()}
                  className="gap-3 px-3 py-3"
                >
                  <BellRing />
                  <span className="flex flex-col gap-1">
                    Aktifkan notifikasi perangkat
                    <span className="text-xs text-muted-foreground">
                      Untuk approval saat tab lain aktif atau Intgrte ditutup.
                    </span>
                  </span>
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
            {invoices && (count > 0 || pv.error || (pv.canEnable && !pv.active)) && (
              <DropdownMenuSeparator />
            )}
          </>
        )}
        {invoices && (
          <>
            <DropdownMenuLabel className="text-xs">Aktivitas invoice</DropdownMenuLabel>
            {error ? (
              <div className="flex flex-col gap-3 px-3 py-4">
                <p role="alert" className="m-0 text-xs text-destructive">
                  {error}
                </p>
                <Button variant="outline" size="sm" disabled={busy} onClick={() => void refresh()}>
                  Coba lagi
                </Button>
              </div>
            ) : !data ? (
              <div className="flex flex-col gap-3 p-3" role="status" aria-label="Memuat notifikasi">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : data.rows.length ? (
              <DropdownMenuGroup className="max-h-80 overflow-y-auto">
                {data.rows.map((invoice) => {
                  const status = notificationStatus(invoice.syncStatus);
                  const Icon = status.attention ? CircleAlert : FileText;
                  return (
                    <DropdownMenuItem
                      key={invoice.id}
                      className="items-start gap-3 px-3 py-3"
                      onSelect={() => onInvoice(invoice)}
                    >
                      <Icon className="mt-1" aria-hidden="true" />
                      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <span className="flex flex-wrap items-center gap-2">
                          <strong className="text-xs font-medium">{invoice.number}</strong>
                          <Badge variant={status.variant}>{status.label}</Badge>
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {invoice.customer}
                        </span>
                        <span className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {invoice.error || invoice.exception || status.description}
                        </span>
                      </span>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuGroup>
            ) : (
              <Empty className="px-4 py-7">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Bell />
                  </EmptyMedia>
                  <EmptyTitle>
                    {count ? 'Tidak ada notifikasi invoice' : 'Belum ada notifikasi'}
                  </EmptyTitle>
                  <EmptyDescription>
                    Status invoice akan muncul setelah ada invoice tersimpan.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem className="justify-between px-3 py-3" onSelect={onAll}>
                Lihat detail notifikasi <ArrowRight aria-hidden="true" />
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
