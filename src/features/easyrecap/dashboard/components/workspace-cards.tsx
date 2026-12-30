import { useEffect, useState } from 'react';
import { ClipboardCheck, Files, History, ListChecks, Settings2, Users, Wallet } from 'lucide-react';
import { useWorkspace } from '@/components/common/workspace-context';
import { useNotificationState } from '@/features/notifications/components/notification-provider';
import { pvMenuLabels } from '@/features/payment-voucher/types';
import { getVoucherCounts, type VoucherCounts } from '../services/dashboard.service';
import { cn } from '@/lib/cn';
import { Card } from '@/components/ui/card';
import { ArrowUpRight } from 'lucide-react';
import { StatCard } from './stat-card';

const queues = [
  ['pvPayments', 'payments', Wallet, 'Sedang diproses'],
  ['pvRequests', 'requests', Files, 'Total pengajuan'],
  ['pvLists', 'lists', ListChecks, 'Menunggu persetujuan'],
] as const;
const tools = [
  ['users', Users, 'User Management', 'Kelola pengguna dan hak akses'],
  ['settings', Settings2, 'Settings', 'Buka pengaturan ruang kerja'],
  ['audit', History, 'Audit Log', 'Telusuri riwayat aktivitas'],
] as const;

function QueueSummary({
  queue,
  counts,
}: {
  queue: (typeof queues)[number];
  counts: VoucherCounts | null;
}) {
  const { navigate } = useWorkspace();
  const [view, key, Icon, hint] = queue;
  const value = counts?.[key];
  const requests = counts?.requestStatus;
  const lists = counts?.listStatus;
  const payments = counts?.paymentStatus;
  const stats: [string, number][] = [];
  if (key === 'requests' && requests) {
    stats.push(
      ['Draft', requests.draft],
      ['Menunggu', requests.waiting],
      ['Disetujui', requests.ready],
      ['Dikembalikan', requests.returned],
    );
  } else if (key === 'lists' && lists) {
    stats.push(
      ['Draft', lists.draft],
      ['Diproses', lists.processing],
      ['Selesai', lists.done],
      ['Dikembalikan', lists.returned],
    );
  } else if (key === 'payments' && payments && value != null) {
    stats.push(['Diproses', value], ['Selesai', payments.done]);
  }
  const showPaymentTotal = key === 'payments' && payments && value != null;
  const total = showPaymentTotal ? value + payments.done : value;
  return (
    <StatCard
      title={pvMenuLabels[view]}
      icon={Icon}
      onOpen={() => navigate(view)}
      className="@container justify-between gap-5 p-6"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1" aria-live="polite">
        <strong className="font-display text-5xl font-medium tabular-nums">
          {total?.toLocaleString('id-ID') ?? '—'}
        </strong>
        <span className="text-muted-foreground">
          {!counts
            ? 'Memuat ringkasan…'
            : total == null
              ? 'Ringkasan belum tersedia'
              : showPaymentTotal
                ? 'Total pembayaran'
                : hint}
        </span>
      </div>
      {stats.length > 0 && (
        <dl
          className={cn('grid grid-cols-2 gap-2', stats.length === 4 && '@min-[28rem]:grid-cols-4')}
        >
          {stats.map(([label, number]) => (
            <div
              key={label}
              className={cn(
                'rounded-2xl bg-muted/70 px-2 py-2 text-center',
                label === 'Dikembalikan' && number > 0 && 'bg-highlight text-highlight-foreground',
              )}
            >
              <dt className="text-xs [overflow-wrap:anywhere]">{label}</dt>
              <dd className="mt-1 text-base font-semibold tabular-nums">
                {number.toLocaleString('id-ID')}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </StatCard>
  );
}

export function VoucherCards() {
  const { canAccess, navigate } = useWorkspace();
  const { pv } = useNotificationState();
  const approval = canAccess('pvApprovals');
  const available = queues.filter(([view]) => canAccess(view));
  const needsCounts = available.length > 0;
  const [counts, setCounts] = useState<VoucherCounts | null>(null);
  useEffect(() => {
    if (!needsCounts) return;
    const controller = new AbortController();
    getVoucherCounts(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setCounts(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setCounts({});
      });
    return () => controller.abort();
  }, [needsCounts]);
  if (!approval && !needsCounts) return null;

  const first = pv.items[0];
  return (
    <section
      aria-label="Payment Voucher"
      className={cn('mb-7', available.length + Number(approval) === 1 && 'mx-auto max-w-2xl')}
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Payment Voucher</h2>
        <span className="text-xs text-muted-foreground">Semua periode · Sesuai penugasan</span>
      </div>
      <div
        className={cn(
          'grid gap-4 mobile:gap-3',
          approval && needsCounts && 'min-[900px]:grid-cols-2',
        )}
      >
        {approval && (
          <StatCard
            title="Approval Payment Voucher"
            icon={ClipboardCheck}
            tone="brand"
            onOpen={() => navigate('pvApprovals')}
            className="isolate justify-between gap-6 p-6"
          >
            <ClipboardCheck
              aria-hidden
              className="pointer-events-none absolute -right-6 -bottom-8 -z-10 size-52 -rotate-12 text-white/[0.07] mobile:size-40"
              strokeWidth={1.25}
            />
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1" aria-live="polite">
              {pv.taskStatus === 'ready' ? (
                <>
                  <strong className="font-display text-5xl font-medium tabular-nums">
                    {pv.items.length}
                  </strong>
                  <span>Menunggu persetujuan Anda</span>
                </>
              ) : pv.taskStatus === 'loading' ? (
                'Memuat tugas…'
              ) : (
                'Buka Approval untuk memeriksa tugas.'
              )}
            </div>
            {pv.taskStatus === 'ready' && (
              <div className="border-t border-current/20 pt-3 text-xs leading-relaxed [overflow-wrap:anywhere]">
                {first ? (
                  <>
                    {first.number} · {first.role}
                    {pv.items.length > 1 && (
                      <span className="ml-2 inline-block rounded-full bg-white/15 px-2 py-1">
                        +{pv.items.length - 1} lainnya
                      </span>
                    )}
                  </>
                ) : (
                  'Tidak ada tugas yang menunggu saat ini.'
                )}
              </div>
            )}
          </StatCard>
        )}
        {available.length === 1 ? (
          <QueueSummary queue={available[0]} counts={counts} />
        ) : (
          needsCounts && (
            <div
              className={cn(
                'grid min-w-0 gap-3',
                !approval && 'grid-cols-[repeat(auto-fit,minmax(min(100%,290px),1fr))]',
              )}
            >
              {available.map(([view, key, Icon, hint]) => (
                <Card
                  key={view}
                  className="relative flex-row items-center gap-4 px-5 py-4 mobile:gap-3 mobile:px-4 motion-safe:transition-shadow hover:shadow-lg focus-within:ring-2 focus-within:ring-ring"
                >
                  <span
                    className={cn(
                      'grid size-10 shrink-0 place-items-center rounded-full',
                      key === 'payments' && counts?.payments
                        ? 'bg-highlight text-highlight-foreground'
                        : 'bg-muted text-foreground',
                    )}
                  >
                    <Icon size={18} aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      className="text-left text-sm font-semibold text-inherit after:absolute after:inset-0 focus-visible:outline-none"
                      onClick={() => navigate(view)}
                    >
                      {pvMenuLabels[view]}
                    </button>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {!counts
                        ? 'Memuat ringkasan…'
                        : counts[key] == null
                          ? 'Ringkasan belum tersedia'
                          : hint}
                    </p>
                  </div>
                  <strong className="font-display text-2xl font-medium tabular-nums">
                    {counts?.[key]?.toLocaleString('id-ID') ?? '—'}
                  </strong>
                  <ArrowUpRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                </Card>
              ))}
            </div>
          )
        )}
      </div>
    </section>
  );
}

export function WorkspaceTools() {
  const { canAccess, navigate, operate } = useWorkspace();
  const available = tools.filter(([view]) => canAccess(view));
  if (!available.length)
    return !operate && !canAccess('pvHome') ? (
      <p className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
        Belum ada menu kerja yang aktif. Hubungi Super Admin untuk meminta akses.
      </p>
    ) : null;
  return (
    <section
      aria-label="Administrasi"
      className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-4"
    >
      {available.map(([view, icon, title, hint]) => (
        <StatCard key={view} title={title} icon={icon} onOpen={() => navigate(view)}>
          <span className="text-xs text-muted-foreground">{hint}</span>
        </StatCard>
      ))}
    </section>
  );
}
