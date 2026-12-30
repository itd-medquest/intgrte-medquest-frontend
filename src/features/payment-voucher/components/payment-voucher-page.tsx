'use client';
import slider from './voucher-slider.module.css';
import { PVHelp } from './pv-help';
import { moduleTitles, type Destination } from '../purchase-types';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CornerUpLeft,
  FileCheck2,
  FilePlus2,
  FileText,
  ReceiptText,
  Layers3,
  RefreshCw,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Modal } from '@/components/ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldLabel, FieldDescription } from '@/components/ui/field';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger, TabsCount } from '@/components/ui/tabs';
import { SummaryFilterCard } from '@/components/ui/summary-filter-card';
import mobile from './payment-voucher-mobile.module.css';
import { PVListFilters } from './pv-list-filters';
import { matchesPVPeriod } from '../lib/list-filters';
import { useWorkspace } from '@/components/common/workspace-context';
import { cn } from '@/lib/cn';
import { dateOnly, dateTime } from '@/lib/format';
import { currencyOf, pvMoney, totalsLabel } from '../lib/currency';
import { PVListDocument } from './pv-list-document';
import { PVListSummary } from './pv-list-summary';
import { DeleteDraft, PrintVoucher } from './voucher-actions';
import { VoucherPreviewDialog } from './voucher-preview-dialog';
import { usePaymentVoucher } from '../hooks/use-payment-voucher';
import {
  eligibleVouchers,
  voucherTitle,
  voucherApprovalPerson,
  listApprovalPerson,
  approvalTasks,
} from '../lib/workflow-view';
import {
  pvMenuLabels,
  roleNames,
  type PVList,
  type PVView,
  type Voucher,
  type BusinessRole,
} from '../types';
import { ApprovalTracking } from './tracking';
import { VoucherDocument } from './documents';
import { VoucherInvoices } from './voucher-invoices';
import { voucherInvoices } from '../lib/voucher-format';
import { VoucherEditor } from './voucher-editor';
import { CompletePayment, DecisionDialog, ListBuilder } from './workflow-dialogs';
import { downloadProof } from '../services/payment-voucher-api';
import { VoucherProcessStatus } from './voucher-process-status';
import { PurchaseSyncBadge } from './purchase-sync-badge';
import { PurchaseReviewPanel } from './purchase-review-panel';
import { PurchaseSyncQueue } from './purchase-sync-queue';

const descriptions: Record<PVView, string> = {
  pvRequests: 'Dari invoice vendor menjadi pengajuan pembayaran yang dapat ditelusuri.',
  pvLists: 'Susun pengajuan bertanda tangan lengkap menjadi satu daftar pembayaran per PT.',
  pvPayments: 'Pantau transfer di luar sistem sampai Services menandai pembayaran selesai.',
  pvApprovals: 'Periksa rincian, tanda tangani, dan telusuri setiap keputusan pengajuan.',
};
const statusLabels: Record<string, string> = {
  draft: 'Draft',
  checker: 'Menunggu Checked by',
  head: 'Menunggu Head Dept.',
  director: 'Menunggu Direktur',
  ready: 'Approval lengkap',
  returned: 'Dikembalikan',
  approval: 'Menunggu approval',
  processing: 'Proses',
  done: 'Selesai',
};
function Status({ value, className }: { value: string; className?: string }) {
  return (
    <Badge
      className={className}
      variant={
        ['ready', 'done'].includes(value)
          ? 'success'
          : value === 'returned'
            ? 'destructive'
            : ['checker', 'head', 'director', 'approval'].includes(value)
              ? 'warning'
              : value === 'processing'
                ? 'info'
                : 'outline'
      }
    >
      {statusLabels[value] ?? value}
    </Badge>
  );
}
type ApprovalTasks = ReturnType<typeof approvalTasks>;

function TaskBadge({ item }: { item: ApprovalTasks[number] }) {
  return (
    <Badge
      variant={
        item.approval.status === 'approved'
          ? 'success'
          : item.approval.status === 'returned'
            ? 'destructive'
            : 'warning'
      }
    >
      {item.approval.status === 'approved'
        ? 'Saya setujui'
        : item.approval.status === 'returned'
          ? 'Saya kembalikan'
          : 'Menunggu saya'}
    </Badge>
  );
}

function SummaryAmount({ value }: { value: string }) {
  return (
    <>
      {value.split(' · ').map((amount, index) => {
        const digits = amount.replace(/^[^0-9-]+/, '');
        return (
          <span key={amount} className={cn(mobile.amount, digits.length > 11 && mobile.longAmount)}>
            {index > 0 && <span className="mobile:hidden"> · </span>}
            {amount.replace(/\s+/, ' ')}
          </span>
        );
      })}
    </>
  );
}

const mobileCard =
  'mobile:min-w-0 mobile:rounded-2xl mobile:border mobile:border-border mobile:bg-card mobile:p-3.5 mobile:shadow-xs mobile:wrap-anywhere';
const mobilePanel = 'mobile:bg-muted/60 mobile:px-3 mobile:text-xs';

function MobileHistory({
  groups,
  onReview,
}: {
  groups: Map<string, ApprovalTasks>;
  onReview: (id: string) => void;
}) {
  return (
    <ul
      aria-label="Riwayat persetujuan"
      className="hidden mobile:grid gap-3 bg-muted/40 p-3 border-t border-border"
    >
      {Array.from(groups, ([key, decisions]) => {
        const item = decisions[0];
        return (
          <li key={key} className={mobileCard}>
            <div className="flex flex-col gap-1">
              <strong className="text-sm">
                {item.kind === 'list' ? 'PV List · ' : ''}
                {item.label}
              </strong>
              <Company id={item.companyId} />
              <span className="text-xs font-medium text-info-foreground">{item.number}</span>
            </div>
            <ul className={cn(mobilePanel, 'my-3 grid gap-3 rounded-xl py-3')}>
              {decisions.map((decision) => {
                const { approval } = decision;
                return (
                  <li
                    key={approval.role}
                    className="flex flex-wrap items-center justify-between gap-1.5"
                  >
                    <div className="flex flex-col gap-0.5 text-xs font-medium">
                      {roleNames[approval.role]}
                      {approval.at && (
                        <time
                          dateTime={approval.at}
                          className="text-[11px] font-normal text-muted-foreground"
                        >
                          {dateTime(approval.at)} WIB
                        </time>
                      )}
                    </div>
                    <TaskBadge item={decision} />
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-base tabular-nums">{item.amountLabel}</strong>
              <Button
                variant="outline"
                size="sm"
                className="min-h-10"
                onClick={() => onReview(item.id)}
              >
                Review
                <ArrowRight data-icon="inline-end" />
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Company({ id }: { id: string }) {
  const { companies } = usePaymentVoucher();
  return (
    <span className="text-xs text-muted-foreground">
      {companies.find((company) => company.id === id)?.name ?? id}
    </span>
  );
}

export function PaymentVoucherPage({ view }: { view: PVView }) {
  const { actor } = useWorkspace();
  const { state, directory, storageError, reload, companies } = usePaymentVoucher();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const selectedId = params.get('id');
  const [search, setSearch] = useState('');
  const [company, setCompany] = useState('all');
  const [status, setStatus] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [listTab, setListTab] = useState('lists');
  const showingReady = view === 'pvLists' && listTab === 'ready';
  const preferredRole =
    view === 'pvRequests'
      ? 'requester'
      : view === 'pvLists'
        ? 'finance'
        : view === 'pvPayments'
          ? 'services'
          : 'checker';
  const person = directory.find((person) => person.role === preferredRole);
  const scope =
    view === 'pvApprovals' || view === 'pvRequests'
      ? directory
      : directory.filter((person) => person.role === preferredRole);
  const companyIds = new Set(scope.flatMap((person) => person.companyIds));
  const [tab, setTab] = useState('pending');
  const [editor, setEditor] = useState<Voucher | 'new' | null>(null);
  const [builder, setBuilder] = useState<PVList | 'new' | null>(null);
  const [decision, setDecision] = useState<{
    id: string;
    kind: 'voucher' | 'list';
    returning: boolean;
    role: BusinessRole;
  } | null>(null);
  const [completing, setCompleting] = useState<PVList | null>(null);
  const [peek, setPeek] = useState<{ voucher: Voucher; trigger: HTMLButtonElement } | null>(null);
  useEffect(() => {
    setCompany('all');
    setStatus('all');
    setSearch('');
    setFrom('');
    setTo('');
    setTab('pending');
    setListTab('lists');
  }, [view]);
  function open(id: string) {
    router.push(`${pathname}?id=${encodeURIComponent(id)}`, { scroll: false });
  }
  function back() {
    router.push(pathname, { scroll: false });
  }
  const vouchers = state.vouchers.filter((item) => companyIds.has(item.companyId));
  const lists = state.lists.filter((item) => companyIds.has(item.companyId));
  const matches = (text: string) =>
    text.toLocaleLowerCase('id-ID').includes(search.trim().toLocaleLowerCase('id-ID'));
  const matchesCompany = (id: string) => company === 'all' || company === id;
  const baseVouchers = vouchers.filter(
    (item) =>
      matchesCompany(item.companyId) &&
      matchesPVPeriod(item.createdAt, from, to) &&
      matches(
        [
          item.number,
          item.purchaseHeader?.formNumber,
          item.referenceNumber,
          item.paidTo?.name,
          item.requester,
          ...voucherInvoices(item).flatMap((line) => [line.vendor, line.invoiceNumber]),
        ].join(' '),
      ),
  );
  const baseLists = lists.filter(
    (item) =>
      (view !== 'pvPayments' || ['processing', 'done'].includes(item.status)) &&
      matchesCompany(item.companyId) &&
      matchesPVPeriod(item.createdAt, from, to) &&
      matches(
        [
          item.number,
          item.checkedBy,
          ...item.voucherIds.map(
            (id) => state.vouchers.find((voucher) => voucher.id === id)?.vendor,
          ),
        ].join(' '),
      ),
  );
  const waiting = ['checker', 'head', 'director'];
  const eligibleIds = new Set(
    companies.flatMap((company) =>
      eligibleVouchers(state, company.id).map((voucher) => voucher.id),
    ),
  );
  const readyVouchers = vouchers.filter((item) => eligibleIds.has(item.id));
  const readyRows = baseVouchers.filter((item) => eligibleIds.has(item.id));
  const voucherRows = showingReady
    ? readyRows
    : baseVouchers.filter(
        (item) =>
          status === 'all' ||
          (status === 'eligible'
            ? eligibleIds.has(item.id)
            : status === 'waiting'
              ? waiting.includes(item.status)
              : item.status === status),
      );
  const listRows = baseLists.filter((item) => status === 'all' || item.status === status);
  const allTasks = approvalTasks(state, directory);
  const tasks = allTasks.filter(
    (item) =>
      matchesCompany(item.companyId) &&
      matchesPVPeriod(item.createdAt, from, to) &&
      matches([item.number, item.label, roleNames[item.approval.role]].join(' ')),
  );
  const visibleTasks = tasks.filter(
    (item) =>
      (tab === 'pending'
        ? item.pending && item.approval.status === 'pending'
        : item.approval.status !== 'pending') &&
      (status === 'all' || status === item.approval.status),
  );
  const historyGroups = new Map<string, ApprovalTasks>();
  if (view === 'pvApprovals' && tab === 'history') {
    for (const item of visibleTasks) {
      const key = item.kind + ':' + item.id;
      const group = historyGroups.get(key);
      if (group) group.push(item);
      else historyGroups.set(key, [item]);
    }
  }
  function openDecision(id: string, kind: 'voucher' | 'list', returning: boolean) {
    const voucher = kind === 'voucher' ? state.vouchers.find((item) => item.id === id) : undefined;
    const list = kind === 'list' ? state.lists.find((item) => item.id === id) : undefined;
    const signer = voucher
      ? voucherApprovalPerson(voucher, directory)
      : list
        ? listApprovalPerson(list, directory)
        : undefined;
    if (!signer) {
      toast.error(
        'Tugas approval sudah berubah atau tidak tersedia untuk akun Anda. Muat ulang data.',
      );
      return;
    }
    setDecision({ id, kind, returning, role: signer.role });
  }
  const selectedVoucher =
    (view === 'pvRequests' || view === 'pvApprovals' || view === 'pvLists') &&
    !!selectedId &&
    vouchers.find(
      (item) =>
        item.id === selectedId &&
        (view !== 'pvLists' || eligibleIds.has(item.id)) &&
        (view !== 'pvApprovals' ||
          allTasks.some((task) => task.kind === 'voucher' && task.id === item.id)),
    );
  const selectedList =
    view !== 'pvRequests' &&
    !!selectedId &&
    lists.find(
      (item) =>
        item.id === selectedId &&
        (view !== 'pvApprovals' ||
          allTasks.some((task) => task.kind === 'list' && task.id === item.id)) &&
        (view !== 'pvPayments' || ['processing', 'done'].includes(item.status)),
    );
  const isDetail = !!selectedId;
  const canCreate = person?.role === 'requester';
  const canBuild = person?.role === 'finance';

  type Summary = {
    label: string;
    value: number;
    hint: string;
    icon: LucideIcon;
    tone?: 'brand' | 'highlight';
    displayValue?: string;
    status: string;
  };
  const stats: Summary[] =
    view === 'pvRequests'
      ? [
          {
            label: 'Nilai pengajuan',
            value: 0,
            displayValue: totalsLabel(baseVouchers),
            hint: 'Total pengajuan dalam periode',
            icon: Wallet,
            status: 'all',
          },
          {
            label: 'Menunggu persetujuan',
            value: baseVouchers.filter((item) => waiting.includes(item.status)).length,
            hint: 'Head Departemen, Direktur, dan Checked by',
            icon: Clock3,
            status: 'waiting',
          },
          {
            label: 'Siap disusun ke PV List',
            value: baseVouchers.filter((item) => eligibleIds.has(item.id)).length,
            hint: 'Persetujuan pengajuan sudah lengkap',
            icon: FileCheck2,
            tone: 'brand',
            status: 'eligible',
          },
        ]
      : showingReady
        ? [
            {
              label: 'PV siap disusun',
              value: readyRows.length,
              hint: 'Approval lengkap dan belum masuk PV List',
              icon: FileCheck2,
              tone: 'brand',
              status: 'all',
            },
            {
              label: 'Nilai PV siap disusun',
              value: 0,
              displayValue: totalsLabel(readyRows),
              hint: 'Total PV yang tersedia dalam periode',
              icon: Wallet,
              status: 'all',
            },
            {
              label: 'Perusahaan',
              value: new Set(readyRows.map((item) => item.companyId)).size,
              hint: 'Susun PV List terpisah untuk setiap PT',
              icon: Layers3,
              status: 'all',
            },
          ]
        : view === 'pvApprovals'
          ? [
              {
                label: 'Pengajuan Menunggu',
                value: tasks.filter((item) => item.pending && item.approval.status === 'pending')
                  .length,
                hint: 'Tugas persetujuan untuk akun Anda',
                icon: Clock3,
                status: 'pending',
              },
              {
                label: 'Pengajuan Disetujui',
                value: tasks.filter((item) => item.approval.status === 'approved').length,
                hint: 'Persetujuan Anda telah tercatat',
                icon: CheckCheck,
                tone: 'brand',
                status: 'approved',
              },
              {
                label: 'Pengajuan Dikembalikan',
                value: tasks.filter((item) => item.approval.status === 'returned').length,
                hint: 'Pengajuan perlu diperbaiki admin',
                icon: CornerUpLeft,
                tone: 'highlight',
                status: 'returned',
              },
            ]
          : [
              {
                label: 'Nilai daftar pembayaran',
                value: 0,
                displayValue: totalsLabel(
                  baseLists.flatMap((list) =>
                    state.vouchers.filter((voucher) => list.voucherIds.includes(voucher.id)),
                  ),
                ),
                hint: 'Total PV List dalam periode',
                icon: Wallet,
                status: 'all',
              },
              {
                label: view === 'pvPayments' ? 'Sedang diproses' : 'Menunggu approval',
                value: baseLists.filter(
                  (item) => item.status === (view === 'pvPayments' ? 'processing' : 'approval'),
                ).length,
                hint:
                  view === 'pvPayments'
                    ? 'Transfer sedang diproses di luar sistem'
                    : 'Menunggu Direktur dan Services',
                icon: Clock3,
                status: view === 'pvPayments' ? 'processing' : 'approval',
              },
              {
                label: 'Pembayaran selesai',
                value: baseLists.filter((item) => item.status === 'done').length,
                hint: 'Pembayaran telah ditandai selesai',
                icon: CheckCheck,
                tone: 'brand',
                status: 'done',
              },
            ];
  function filterStatus(next: string) {
    setStatus(next);
    if (view === 'pvApprovals')
      setTab(next === 'approved' || next === 'returned' ? 'history' : 'pending');
  }
  const statuses = showingReady
    ? [{ value: 'ready', label: 'Approval lengkap' }]
    : view === 'pvApprovals'
      ? [
          { value: 'pending', label: 'Menunggu saya' },
          { value: 'approved', label: 'Saya setujui' },
          { value: 'returned', label: 'Saya kembalikan' },
        ]
      : (view === 'pvRequests'
          ? ['draft', 'waiting', 'head', 'director', 'checker', 'eligible', 'ready', 'returned']
          : view === 'pvPayments'
            ? ['processing', 'done']
            : ['approval', 'returned', 'processing', 'done']
        ).map((value) => ({
          value,
          label:
            value === 'waiting'
              ? 'Menunggu persetujuan'
              : value === 'eligible'
                ? 'Siap disusun ke PV List'
                : statusLabels[value],
        }));
  const backButton = (
    <Button variant="outline" className="justify-self-start max-md:row-start-1" onClick={back}>
      <ArrowLeft data-icon="inline-start" />
      Kembali ke {pvMenuLabels[view]}
    </Button>
  );
  return (
    <div
      data-pv-page=""
      className={cn('flex min-w-0 flex-col', mobile.page, selectedVoucher ? 'gap-3' : 'gap-6')}
    >
      {storageError && (
        <Alert variant="destructive">
          <AlertDescription>{storageError}</AlertDescription>
        </Alert>
      )}
      <div className="page-heading flex flex-wrap items-center justify-between gap-5">
        <div
          className={cn(
            isDetail &&
              'grid w-full items-center gap-x-4 gap-y-2 md:grid-cols-[minmax(0,1fr)_auto]',
          )}
        >
          {selectedVoucher ? (
            <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 md:col-span-2">
              <div className="flex min-w-0 items-center gap-1">
                <h1 className="min-w-0 wrap-anywhere">{voucherTitle(selectedVoucher)}</h1>
                <PVHelp guide="voucher" />
              </div>
              <Status
                value={selectedVoucher.status}
                className="ml-auto h-8 px-3 text-sm font-semibold"
              />
            </div>
          ) : (
            <div className="flex min-w-0 items-center gap-1">
              <h1 className="min-w-0 wrap-anywhere">
                {isDetail
                  ? selectedList
                    ? selectedList.number
                    : 'Rincian dokumen'
                  : pvMenuLabels[view]}
              </h1>
              <PVHelp guide={isDetail ? 'list' : view} />
            </div>
          )}
          {isDetail && !selectedVoucher && backButton}
          {selectedVoucher ? (
            <div className="flex flex-wrap items-center gap-2 md:col-span-2">
              <VoucherProcessStatus
                status={
                  selectedVoucher.payment?.status ??
                  state.lists.find((list) => list.voucherIds.includes(selectedVoucher.id))?.status
                }
              />
              <Badge variant="outline">Versi {selectedVoucher.version}</Badge>
              <div className="flex min-w-0 items-center gap-2 wrap-anywhere">
                <Company id={selectedVoucher.companyId} />
                <span className="shrink-0 border-l border-border pl-2 text-xs text-muted-foreground">
                  {selectedVoucher.invoices?.[0]?.manualEntry
                    ? 'Entri manual'
                    : `${voucherInvoices(selectedVoucher).length} invoice`}
                </span>
              </div>
            </div>
          ) : (
            <p className={cn(isDetail && 'md:col-span-2')}>{descriptions[view]}</p>
          )}
        </div>
        {!isDetail && (
          <div className="flex flex-wrap items-end gap-3">
            {view === 'pvRequests' && canCreate && (
              <Button data-pv-create="" onClick={() => setEditor('new')}>
                <FilePlus2 data-icon="inline-start" />
                Buat pengajuan
              </Button>
            )}
            {view === 'pvLists' && (
              <Button data-pv-create="" disabled={!canBuild} onClick={() => setBuilder('new')}>
                <Layers3 data-icon="inline-start" />
                Buat PV List
              </Button>
            )}
          </div>
        )}
      </div>
      {!scope.length && (
        <Alert variant="warning">
          <AlertDescription>
            Anda belum memiliki penugasan untuk peran ini. Atur penugasan PT dan peran Payment
            Voucher melalui User Management.
          </AlertDescription>
        </Alert>
      )}
      {isDetail ? (
        <>
          {selectedVoucher ? (
            <VoucherDetail
              key={`${selectedVoucher.id}:${selectedVoucher.version}`}
              voucher={selectedVoucher}
              backButton={backButton}
              onEdit={() => setEditor(selectedVoucher)}
              onDecide={(returning) => openDecision(selectedVoucher.id, 'voucher', returning)}
            />
          ) : selectedList ? (
            <ListDetail
              list={selectedList}
              onDecide={(returning) => openDecision(selectedList.id, 'list', returning)}
              onRevise={() => setBuilder(selectedList)}
              onComplete={() => setCompleting(selectedList)}
              onVoucher={(voucher, trigger) => setPeek({ voucher, trigger })}
            />
          ) : (
            <NoRows
              title="Dokumen tidak tersedia"
              description="Dokumen ini tidak ditemukan atau akun Anda tidak memiliki akses."
            />
          )}
        </>
      ) : (
        <PVListWorkspace
          enabled={view === 'pvLists' || view === 'pvApprovals'}
          value={view === 'pvApprovals' ? tab : listTab}
          onChange={(value) => {
            setStatus('all');
            if (view === 'pvApprovals') {
              setTab(value);
              return;
            }
            setListTab(value);
            setFrom('');
            setTo('');
          }}
        >
          <div
            className={cn('grid grid-cols-1 gap-3 lg:grid-cols-3', mobile.summary)}
            aria-label="Ringkasan Payment Voucher"
          >
            {stats.map((item) => (
              <SummaryFilterCard
                key={item.label}
                label={item.label}
                value={item.value}
                displayValue={
                  item.displayValue ? <SummaryAmount value={item.displayValue} /> : undefined
                }
                hint={item.hint}
                icon={item.icon}
                tone={item.tone}
                active={status !== 'all' && status === item.status}
                loading={refreshing}
                controls="pv-document-list"
                onSelect={() => filterStatus(status === item.status ? 'all' : item.status)}
              />
            ))}
          </div>
          {view === 'pvApprovals' && (
            <PurchaseSyncQueue
              vouchers={state.vouchers.filter(
                (voucher) =>
                  voucher.status === 'ready' &&
                  voucher.purchaseSync &&
                  voucher.purchaseSync.status !== 'synced' &&
                  directory.some(
                    (person) =>
                      person.role === 'checker' && person.companyIds.includes(voucher.companyId),
                  ),
              )}
              onOpen={open}
            />
          )}
          <Card
            id="pv-document-list"
            className={cn('min-w-0 overflow-hidden', mobile.documents)}
            aria-busy={refreshing}
          >
            <CardHeader className="flex-wrap items-start gap-4">
              <div className="min-w-0 flex-1 basis-56">
                <CardTitle>
                  {showingReady
                    ? 'PV siap disusun'
                    : view === 'pvApprovals'
                      ? 'Tugas persetujuan'
                      : view === 'pvRequests'
                        ? 'Daftar pengajuan'
                        : view === 'pvPayments'
                          ? 'Daftar proses pembayaran'
                          : 'Daftar PV List'}
                </CardTitle>
                <CardDescription>
                  {showingReady
                    ? 'PV dengan approval lengkap yang belum dimasukkan ke PV List. Kelompokkan berdasarkan PT untuk menyusun daftar pembayaran.'
                    : view === 'pvApprovals'
                      ? `Tugas untuk ${actor.name} sesuai penugasan dan perusahaan.`
                      : view === 'pvLists'
                        ? 'Satu daftar untuk satu PT. Setiap PV hanya berada dalam satu daftar.'
                        : 'Buka rincian untuk melihat dokumen, PIC, dan riwayat status.'}
                </CardDescription>
              </div>
              <div
                className={cn(
                  'ml-auto flex max-w-full flex-wrap items-center justify-end gap-3',
                  view === 'pvApprovals' || view === 'pvLists' ? mobile.toolbar : mobile.refresh,
                )}
              >
                {view === 'pvApprovals' && (
                  <TabsList
                    variant="pill"
                    aria-label="Tugas persetujuan"
                    className="max-w-full max-[360px]:[&>[role=tab]]:px-1 max-[360px]:[&>[role=tab]]:text-xs"
                  >
                    <TabsTrigger value="pending">Menunggu saya</TabsTrigger>
                    <TabsTrigger value="history">Riwayat saya</TabsTrigger>
                  </TabsList>
                )}
                {view === 'pvLists' && (
                  <TabsList variant="pill" aria-label="Daftar pembayaran" className="max-w-full">
                    <TabsTrigger value="lists" aria-label="Daftar PV List">
                      <span className="mobile:hidden">Daftar PV List</span>
                      <span className="hidden mobile:inline">PV List</span>{' '}
                      <TabsCount>{lists.length}</TabsCount>
                    </TabsTrigger>
                    <TabsTrigger value="ready" aria-label="PV siap disusun">
                      <span className="mobile:hidden">PV siap disusun</span>
                      <span className="hidden mobile:inline">Siap disusun</span>{' '}
                      <TabsCount>{readyVouchers.length}</TabsCount>
                    </TabsTrigger>
                  </TabsList>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className={
                    view === 'pvApprovals'
                      ? 'max-sm:size-7 max-sm:px-0 max-sm:has-data-[icon=inline-start]:pl-0'
                      : undefined
                  }
                  aria-label="Muat ulang"
                  title="Muat ulang"
                  disabled={refreshing}
                  onClick={async () => {
                    setRefreshing(true);
                    try {
                      await reload();
                    } finally {
                      setRefreshing(false);
                    }
                  }}
                >
                  <RefreshCw data-icon="inline-start" />
                  <span className={view === 'pvApprovals' ? 'max-sm:hidden' : undefined}>
                    Muat ulang
                  </span>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 px-0 pb-0">
              <PVListPanel enabled={view === 'pvLists'} value={listTab}>
                <PVListFilters
                  search={search}
                  company={company}
                  status={status}
                  from={from}
                  to={to}
                  companies={companies.filter((company) => companyIds.has(company.id))}
                  statuses={statuses}
                  onSearch={setSearch}
                  onCompany={setCompany}
                  onStatus={filterStatus}
                  onPeriod={(range) => {
                    setFrom(range.dateFrom);
                    setTo(range.dateTo);
                  }}
                  periodLabel={
                    view === 'pvRequests' || showingReady
                      ? 'Periode pengajuan'
                      : view === 'pvApprovals'
                        ? 'Periode dokumen'
                        : 'Periode pembuatan PV List'
                  }
                />
                <p className="m-0 px-5 text-xs text-muted-foreground mobile:sr-only">
                  Ringkasan mengikuti pencarian, perusahaan, dan periode. Filter status berlaku pada
                  daftar.
                </p>
                {view === 'pvApprovals' ? (
                  ['pending', 'history'].map((value) => (
                    <TabsContent key={value} value={value}>
                      {value === 'history' && historyGroups.size > 0 && (
                        <MobileHistory groups={historyGroups} onReview={open} />
                      )}
                      <div
                        className={cn('overflow-x-auto', value === 'history' && 'mobile:hidden')}
                      >
                        <Table className={mobile.tasks}>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Dokumen</TableHead>
                              <TableHead>Perusahaan</TableHead>
                              <TableHead>Nilai pengajuan</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>
                                <span className="sr-only">Aksi</span>
                              </TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {visibleTasks.map((item) => (
                              <TableRow
                                className={mobileCard}
                                key={`${item.kind}:${item.id}:${item.approval.role}`}
                              >
                                <TableCell className="mobile:flex mobile:flex-col mobile:gap-1">
                                  <strong className="block text-sm mobile:order-last mobile:text-xs mobile:font-medium mobile:text-info-foreground">
                                    {item.number}
                                  </strong>
                                  <span className="mt-1 block text-xs text-muted-foreground mobile:mt-0 mobile:text-sm mobile:font-semibold mobile:text-foreground">
                                    {item.kind === 'list' ? 'PV List / ' : ''}
                                    {item.label}
                                    <span className="mobile:hidden">
                                      {' '}
                                      / {roleNames[item.approval.role]}
                                    </span>
                                  </span>
                                </TableCell>
                                <TableCell>
                                  <Company id={item.companyId} />
                                </TableCell>
                                <TableCell className="whitespace-nowrap font-medium tabular-nums">
                                  {item.amountLabel}
                                </TableCell>
                                <TableCell>
                                  <span className="hidden mobile:block text-xs font-medium">
                                    {roleNames[item.approval.role]}
                                  </span>
                                  <TaskBadge item={item} />
                                </TableCell>
                                <TableCell>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    data-pv-open=""
                                    onClick={() => open(item.id)}
                                  >
                                    Review
                                    <ArrowRight data-icon="inline-end" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                      {!visibleTasks.length && (
                        <NoRows
                          title={
                            tab === 'pending'
                              ? 'Tidak ada tugas approval'
                              : 'Belum ada riwayat persetujuan'
                          }
                          description={
                            search
                              ? 'Coba gunakan pencarian atau filter yang lain.'
                              : 'Tugas akan muncul sesuai PIC, PT, dan tahapan persetujuannya.'
                          }
                        />
                      )}
                    </TabsContent>
                  ))
                ) : view === 'pvRequests' || showingReady ? (
                  <>
                    <div className="overflow-x-auto">
                      <Table className={mobile.requests}>
                        <TableHeader>
                          <TableRow>
                            <TableHead>PV / Vendor</TableHead>
                            <TableHead>Perusahaan</TableHead>
                            <TableHead>Nilai pengajuan</TableHead>
                            <TableHead>Persetujuan</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>
                              <span className="sr-only">Aksi</span>
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {voucherRows.map((item) => (
                            <TableRow key={item.id} className={mobileCard}>
                              <TableCell>
                                <strong className="block text-sm">{item.vendor}</strong>
                                <span className="mt-1 block text-xs text-muted-foreground">
                                  Ref {item.referenceNumber ?? '—'}
                                  <span className="mobile:hidden"> / {item.number}</span>
                                </span>
                                <span className="mt-1 block text-xs text-muted-foreground">
                                  {item.invoices?.[0]?.manualEntry
                                    ? 'Entri manual'
                                    : `${voucherInvoices(item).length} invoice`}{' '}
                                  / {item.invoiceNumber}
                                </span>
                              </TableCell>
                              <TableCell>
                                <Company id={item.companyId} />
                                <span className="mt-1 block text-xs text-muted-foreground">
                                  {item.department}
                                </span>
                                {view === 'pvRequests' && (
                                  <span className="mt-1 block text-xs text-muted-foreground wrap-anywhere">
                                    Pengaju: {item.requester}
                                  </span>
                                )}
                                <span className="hidden mobile:block mt-1 text-xs font-medium text-info-foreground">
                                  {item.number}
                                </span>
                              </TableCell>
                              <TableCell className="whitespace-nowrap font-medium tabular-nums">
                                {pvMoney(item.total, currencyOf(item))}
                              </TableCell>
                              <TableCell
                                className={cn(
                                  mobilePanel,
                                  'mobile:rounded-t-xl mobile:pt-2.5 mobile:pb-2 mobile:flex mobile:flex-wrap mobile:items-center mobile:justify-between mobile:gap-1',
                                )}
                              >
                                <div className="hidden mobile:block text-xs font-medium">
                                  {
                                    item.approvals.filter((step) => step.status === 'approved')
                                      .length
                                  }{' '}
                                  dari {item.approvals.length} tanda tangan
                                </div>
                                <div
                                  className="flex gap-1 mobile:flex-wrap"
                                  aria-label={`${item.approvals.filter((step) => step.status === 'approved').length} dari ${item.approvals.length} tanda tangan`}
                                >
                                  {item.approvals.map((step) => (
                                    <span
                                      key={step.role}
                                      title={`${roleNames[step.role]}: ${step.name} / ${step.status}`}
                                      className={cn(
                                        'flex size-7 mobile:size-5 mobile:text-[9px] items-center justify-center rounded-full border text-[10px]',
                                        step.status === 'approved'
                                          ? 'border-success-foreground/20 bg-success-soft text-success-foreground'
                                          : step.status === 'returned'
                                            ? 'border-destructive/20 bg-destructive/10 text-destructive'
                                            : 'border-border bg-muted text-muted-foreground',
                                      )}
                                    >
                                      {step.status === 'approved' ? (
                                        <Check className="size-3" />
                                      ) : (
                                        step.name
                                          .split(' ')
                                          .map((value) => value[0])
                                          .slice(0, 2)
                                          .join('')
                                      )}
                                    </span>
                                  ))}
                                </div>
                              </TableCell>
                              <TableCell
                                className={cn(mobilePanel, 'mobile:rounded-b-xl mobile:pb-3')}
                              >
                                <div className="flex flex-wrap items-center gap-2 mobile:gap-1">
                                  <Status value={item.status} />
                                  {showingReady && <PurchaseSyncBadge sync={item.purchaseSync} />}
                                  <VoucherProcessStatus
                                    status={
                                      item.payment?.status ??
                                      state.lists.find((list) => list.voucherIds.includes(item.id))
                                        ?.status
                                    }
                                  />
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center justify-end gap-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    data-pv-open=""
                                    onClick={() => open(item.id)}
                                  >
                                    Rincian
                                    <ArrowRight data-icon="inline-end" />
                                  </Button>
                                  {view === 'pvRequests' && <DeleteDraft voucher={item} />}
                                  <PrintVoucher voucher={item} iconOnly />
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                    {!voucherRows.length && (
                      <NoRows
                        title={
                          showingReady
                            ? 'Belum ada PV siap disusun'
                            : 'Tidak ada pengajuan yang sesuai'
                        }
                        description={
                          showingReady
                            ? 'PV akan muncul setelah approval lengkap dan selama belum masuk PV List. Coba periksa pencarian, perusahaan, atau periode.'
                            : 'Coba pencarian lain atau buat pengajuan baru.'
                        }
                      />
                    )}
                  </>
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <Table className={mobile.lists}>
                        <TableHeader>
                          <TableRow>
                            <TableHead>PV List</TableHead>
                            <TableHead>Perusahaan</TableHead>
                            <TableHead>Total</TableHead>
                            <TableHead>Admin PV List</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>
                              <span className="sr-only">Aksi</span>
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {listRows.map((item) => (
                            <TableRow key={item.id} className={mobileCard}>
                              <TableCell>
                                <strong className="block text-sm mobile:text-xs mobile:text-info-foreground mobile:font-medium">
                                  {item.number}
                                </strong>
                                <span className="mt-1 block text-xs text-muted-foreground">
                                  {item.voucherIds.length} pengajuan / {dateOnly(item.createdAt)}
                                </span>
                              </TableCell>
                              <TableCell>
                                <Company id={item.companyId} />
                              </TableCell>
                              <TableCell className="whitespace-nowrap font-medium tabular-nums">
                                {totalsLabel(
                                  state.vouchers.filter((voucher) =>
                                    item.voucherIds.includes(voucher.id),
                                  ),
                                )}
                              </TableCell>
                              <TableCell
                                className={cn(
                                  mobilePanel,
                                  'text-sm mobile:rounded-t-xl mobile:pt-3 mobile:pb-2 mobile:font-medium',
                                )}
                              >
                                <span className="hidden mobile:block text-muted-foreground mb-1">
                                  Admin PV List
                                </span>
                                {item.checkedBy}
                              </TableCell>
                              <TableCell
                                className={cn(mobilePanel, 'mobile:rounded-b-xl mobile:pb-3')}
                              >
                                <Status value={item.status} />
                              </TableCell>
                              <TableCell>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  data-pv-open=""
                                  onClick={() => open(item.id)}
                                >
                                  Rincian
                                  <ArrowRight data-icon="inline-end" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                    {!listRows.length && (
                      <NoRows
                        title={
                          view === 'pvPayments'
                            ? 'Belum ada proses pembayaran'
                            : 'Belum ada PV List yang sesuai'
                        }
                        description={
                          view === 'pvPayments'
                            ? 'Pembayaran masuk ke sini setelah Direktur dan Services menyetujui PV List.'
                            : 'Pilih PT dan susun PV yang sudah ditandatangani lengkap.'
                        }
                      />
                    )}
                  </>
                )}
                <div className="border-t border-border px-5 py-4 text-xs text-muted-foreground">
                  {view === 'pvApprovals' && tab === 'history' && (
                    <span className="hidden mobile:inline">
                      {historyGroups.size} dokumen · {visibleTasks.length} keputusan
                    </span>
                  )}
                  <span
                    className={cn(view === 'pvApprovals' && tab === 'history' && 'mobile:hidden')}
                  >
                    {view === 'pvApprovals'
                      ? visibleTasks.length
                      : view === 'pvRequests' || showingReady
                        ? voucherRows.length
                        : listRows.length}{' '}
                    dokumen
                  </span>
                </div>
              </PVListPanel>
            </CardContent>
          </Card>
        </PVListWorkspace>
      )}
      {editor && (
        <VoucherEditor
          previous={editor === 'new' ? undefined : editor}
          onClose={() => setEditor(null)}
          onSaved={(id) => {
            setEditor(null);
            open(id);
            toast.success('Pengajuan tersimpan.');
          }}
        />
      )}
      {builder && (
        <ListBuilder
          previous={builder === 'new' ? undefined : builder}
          onClose={() => setBuilder(null)}
          onSaved={(id) => {
            setBuilder(null);
            open(id);
            toast.success('PV List diajukan.');
          }}
        />
      )}
      {decision && <DecisionDialog {...decision} onClose={() => setDecision(null)} />}
      {completing && <CompletePayment list={completing} onClose={() => setCompleting(null)} />}
      {peek && (
        <VoucherPreviewDialog
          key={peek.voucher.id}
          voucher={state.vouchers.find((item) => item.id === peek.voucher.id) ?? peek.voucher}
          trigger={peek.trigger}
          onClosed={() => setPeek(null)}
        />
      )}
    </div>
  );
}
function PVListWorkspace({
  enabled,
  value,
  onChange,
  children,
}: {
  enabled: boolean;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  if (!enabled) return <>{children}</>;
  return (
    <Tabs value={value} onValueChange={onChange} className="min-w-0 gap-6">
      {children}
    </Tabs>
  );
}
function PVListPanel({
  enabled,
  value,
  children,
}: {
  enabled: boolean;
  value: string;
  children: ReactNode;
}) {
  if (!enabled) return <>{children}</>;
  return (
    <TabsContent value={value} className="flex min-w-0 flex-col gap-4">
      {children}
    </TabsContent>
  );
}
function NoRows({ title, description }: { title: string; description: string }) {
  return (
    <Empty data-pv-empty="" className="py-12">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FileCheck2 />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
const voucherTabs = [
  { value: 'voucher', label: 'Payment Voucher', compact: 'PV', icon: Wallet },
  { value: 'invoice', label: 'Invoice sumber', compact: 'Invoice', icon: FileText },
  { value: 'purchase', label: 'Module Accurate', compact: 'Module Accurate', icon: ReceiptText },
];

function VoucherDetail({
  voucher,
  backButton,
  onEdit,
  onDecide,
}: {
  voucher: Voucher;
  backButton: ReactNode;
  onEdit: () => void;
  onDecide: (returning: boolean) => void;
}) {
  const { directory, state, saving } = usePaymentVoucher();
  const { canAccess } = useWorkspace();
  const requester = directory.find(
    (person) => person.role === 'requester' && person.companyIds.includes(voucher.companyId),
  );
  const person = voucherApprovalPerson(voucher, directory);
  const canEdit =
    canAccess('pvRequests') &&
    requester?.id === voucher.requesterId &&
    ['draft', 'returned'].includes(voucher.status);
  const pending = !!person && canAccess('pvApprovals');
  const isChecker = person?.role === 'checker';
  const manualEntry = voucher.invoices?.[0]?.manualEntry;
  const [tab, setTab] = useState('voucher');
  const [invoiceOpened, setInvoiceOpened] = useState(false);
  function selectTab(value: string) {
    if (value === 'invoice') setInvoiceOpened(true);
    setTab(value);
  }
  const showSource = manualEntry
    ? !!voucher.attachments?.length
    : !!voucherInvoices(voucher).length;
  const viewingInvoice = tab === 'invoice';
  const viewer = useRef<HTMLDivElement>(null);
  function switchDocument() {
    selectTab(viewingInvoice ? 'voucher' : 'invoice');
    // A shorter document can end above the current reading position.
    requestAnimationFrame(() => {
      const element = viewer.current;
      if (
        element &&
        !element.hidden &&
        element.getBoundingClientRect().bottom < window.innerHeight * 0.55
      ) {
        element.scrollIntoView({
          block: 'start',
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'instant'
            : 'smooth',
        });
      }
    });
  }
  const switchLabel = viewingInvoice
    ? 'Tampilkan Payment Voucher'
    : manualEntry
      ? 'Tampilkan lampiran'
      : 'Tampilkan invoice sumber';
  const Chevron = viewingInvoice ? ChevronLeft : ChevronRight;
  const switchButton = showSource && tab !== 'purchase' && (
    <Button
      type="button"
      size="icon"
      aria-label={switchLabel}
      title={switchLabel}
      className="size-12 shadow-md print:hidden"
      onClick={switchDocument}
    >
      <Chevron aria-hidden className="size-7" />
    </Button>
  );
  const [moduleName, setModuleName] = useState<Destination>(
    voucher.purchaseReview?.destination ?? 'purchase',
  );
  const [purchaseDirty, setPurchaseDirty] = useState(false);
  const [confirmedRevision, setConfirmedRevision] = useState<number | null>(null);
  const reviewRevision = voucher.purchaseRevision ?? 0;
  const canConfirm =
    !saving &&
    (!(voucher.purchaseHeader || voucher.purchaseReview) ||
      (!purchaseDirty && !!voucher.purchaseReview));
  const confirmed = confirmedRevision === reviewRevision && canConfirm;
  const onPurchaseDirtyChange = useCallback((dirty: boolean) => {
    setPurchaseDirty(dirty);
    if (dirty) setConfirmedRevision(null);
  }, []);
  return (
    <div
      className={cn(
        'grid items-start gap-6 mobile:grid-cols-1 2xl:grid-cols-[minmax(0,1fr)_320px]',
        showSource && '2xl:gap-x-16',
      )}
    >
      <div className="flex min-w-0 flex-col gap-5">
        {!voucher.approvals.some((item) => item.role === 'checker') &&
          !state.lists.some((list) => list.voucherIds.includes(voucher.id)) &&
          ['head', 'director', 'ready'].includes(voucher.status) && (
            <Alert variant="info">
              <AlertDescription>
                Pengajuan ini menggunakan alur sebelumnya. Pengajuan baru dan pengajuan ulang
                dimulai dari Head Departemen, lalu Direktur dan Checked by.
              </AlertDescription>
            </Alert>
          )}
        <Tabs value={tab} onValueChange={selectTab} className="min-w-0 gap-4">
          <div className="@container flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {backButton}
              <PrintVoucher voucher={voucher} />
              {switchButton && <div className="lg:hidden">{switchButton}</div>}
            </div>
            <TabsList
              variant="pill"
              aria-label="Dokumen Payment Voucher"
              className="w-full max-w-full justify-start overflow-x-auto [--hover-radius:--spacing(5)] group-data-horizontal/tabs:h-10 @min-[38rem]:w-fit"
            >
              {voucherTabs.map(({ value, label, compact, icon: Icon }) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  aria-label={manualEntry && value === 'invoice' ? 'Lampiran' : label}
                  className="flex-auto group-data-[variant=pill]/tabs-list:px-3 @min-[55rem]:group-data-[variant=pill]/tabs-list:px-4"
                >
                  <Icon aria-hidden className="hidden size-4 @xs:block" />
                  <span className="hidden @min-[55rem]:inline">
                    {manualEntry && value === 'invoice' ? 'Lampiran' : label}
                  </span>
                  <span className="@min-[55rem]:hidden">
                    {manualEntry && value === 'invoice' ? 'Lampiran' : compact}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
            {canEdit && (
              <Button className="ml-auto" data-pv-edit="" onClick={onEdit}>
                {voucher.status === 'returned' ? 'Perbaiki & ajukan kembali' : 'Edit draft'}
              </Button>
            )}
          </div>
          <div
            ref={viewer}
            hidden={tab === 'purchase'}
            className={cn('relative min-w-0 scroll-mt-24', showSource && 'lg:max-2xl:mr-14')}
          >
            <div className="relative overflow-clip">
              <TabsContent
                value="voucher"
                forceMount
                inert={viewingInvoice}
                aria-hidden={viewingInvoice}
                className={slider.panel}
              >
                <div className="hidden mobile:grid gap-1 mb-3 rounded-xl border border-border bg-card p-4 wrap-anywhere print:hidden">
                  <span className="text-xs text-muted-foreground">Nilai pengajuan</span>
                  <strong className="text-xl tabular-nums">
                    {pvMoney(voucher.total, currencyOf(voucher))}
                  </strong>
                  <span className="text-sm font-medium">{voucher.vendor}</span>
                  <span className="text-xs text-muted-foreground">
                    {manualEntry ? 'Referensi' : 'Invoice'} {voucher.invoiceNumber}
                  </span>
                </div>
                <VoucherDocument voucher={voucher} showSummary={false} />
              </TabsContent>
              <TabsContent
                value="invoice"
                forceMount
                inert={!viewingInvoice}
                aria-hidden={!viewingInvoice}
                className={slider.panel}
              >
                {invoiceOpened && <VoucherInvoices voucher={voucher} />}
              </TabsContent>
            </div>
            {switchButton && (
              <div className="absolute inset-y-0 left-full ml-2 hidden lg:block print:hidden">
                <div className="sticky top-[46dvh]">{switchButton}</div>
              </div>
            )}
          </div>
          <TabsContent value="purchase" forceMount className="data-[state=inactive]:hidden">
            <PurchaseReviewPanel
              key={`${voucher.id}:${voucher.version}:${voucher.purchaseRevision ?? 0}`}
              voucher={voucher}
              onDestinationChange={setModuleName}
              onDirtyChange={onPurchaseDirtyChange}
            />
          </TabsContent>
        </Tabs>
        {pending && (
          <Card>
            <CardContent className="flex flex-col items-stretch gap-4 pt-5 pb-5">
              {isChecker && (
                <Field orientation="horizontal">
                  <Checkbox
                    id="pv-checker-reviewed"
                    checked={confirmed}
                    disabled={!canConfirm}
                    onCheckedChange={(value) =>
                      setConfirmedRevision(value === true ? reviewRevision : null)
                    }
                  />
                  <div>
                    <FieldLabel htmlFor="pv-checker-reviewed">
                      Saya telah memeriksa dan memastikan rincian PV serta{' '}
                      {moduleTitles[moduleName]} sudah sesuai.
                    </FieldLabel>
                    {!canConfirm && (
                      <FieldDescription>
                        Lengkapi dan simpan data {moduleTitles[moduleName]} untuk pengiriman ke
                        Accurate. Jika ada ketidaksesuaian, Anda dapat mengembalikan PV tanpa
                        mengeditnya.
                      </FieldDescription>
                    )}
                  </div>
                </Field>
              )}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <strong className="text-sm">Menunggu keputusan Anda</strong>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {person.name} / {roleNames[person.role]}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 mobile:grid mobile:w-full mobile:[&>button]:min-h-11">
                  <Button variant="outline" data-pv-return="" onClick={() => onDecide(true)}>
                    <CornerUpLeft data-icon="inline-start" />
                    Kembalikan
                  </Button>
                  <Button
                    disabled={saving || (isChecker && !confirmed)}
                    data-pv-approve=""
                    onClick={() => onDecide(false)}
                  >
                    <FileCheck2 data-icon="inline-start" />
                    Tanda tangani & setujui
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
      <aside className="flex min-w-0 flex-col gap-5">
        <ApprovalTracking
          items={voucher.approvals}
          history={voucher.history}
          documentNumber={voucher.number}
          version={voucher.version}
        />
      </aside>
    </div>
  );
}
function ListDetail({
  list,
  onDecide,
  onRevise,
  onComplete,
  onVoucher,
}: {
  list: PVList;
  onDecide: (returning: boolean) => void;
  onRevise: () => void;
  onComplete: () => void;
  onVoucher: (voucher: Voucher, trigger: HTMLButtonElement) => void;
}) {
  const { state, directory, companies } = usePaymentVoucher();
  const { canAccess } = useWorkspace();
  const rows = state.vouchers.filter((item) => list.voucherIds.includes(item.id));
  const person = listApprovalPerson(list, directory);
  const services = directory.find(
    (person) => person.role === 'services' && person.companyIds.includes(list.companyId),
  );
  const finance = directory.find(
    (person) => person.role === 'finance' && person.companyIds.includes(list.companyId),
  );
  const canApprove = !!person && canAccess('pvApprovals');
  const canComplete =
    canAccess('pvPayments') &&
    list.status === 'processing' &&
    !!services &&
    list.approvals.some(
      (item) =>
        item.role === 'services' && item.personId === services.id && item.status === 'approved',
    );
  const canRevise =
    canAccess('pvLists') && list.status === 'returned' && finance?.id === list.checkedById;
  return (
    <div className="grid items-start gap-6 mobile:grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-5">
        <PVListSummary
          list={list}
          vouchers={rows}
          companyName={companies.find((company) => company.id === list.companyId)?.name}
          status={<Status value={list.status} />}
          approvalPerson={canApprove ? person : undefined}
          actions={
            canApprove || canRevise || canComplete || list.proofId ? (
              <>
                {canApprove && (
                  <>
                    <Button variant="outline" data-pv-return="" onClick={() => onDecide(true)}>
                      <CornerUpLeft data-icon="inline-start" />
                      Kembalikan
                    </Button>
                    <Button data-pv-approve="" onClick={() => onDecide(false)}>
                      <FileCheck2 data-icon="inline-start" />
                      Tanda tangani &amp; setujui
                    </Button>
                  </>
                )}
                {list.proofId && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      void downloadProof(list.proofId!, list.proof ?? 'Bukti pembayaran').catch(
                        (error) =>
                          toast.error(
                            error instanceof Error ? error.message : 'Bukti belum dapat diunduh.',
                          ),
                      );
                    }}
                  >
                    Unduh bukti pembayaran
                  </Button>
                )}
                {canRevise && (
                  <Button data-pv-revise="" onClick={onRevise}>
                    Revisi PV List
                  </Button>
                )}
                {canComplete && (
                  <Button data-pv-complete="" onClick={onComplete}>
                    <CheckCheck data-icon="inline-start" />
                    Tandai Selesai
                  </Button>
                )}
              </>
            ) : undefined
          }
        />
        <PVListDocument list={list} vouchers={rows} onVoucher={onVoucher} />
        <Alert variant={list.status === 'done' ? 'success' : 'info'} role="status">
          <AlertDescription>
            {list.status === 'approval'
              ? 'Approval Direktur dan Services berjalan paralel. Keduanya harus menyetujui sebelum pembayaran masuk status Proses.'
              : list.status === 'processing'
                ? 'Approval lengkap. Proses transfer dilakukan di luar sistem; PIC Services menandai Selesai setelah pembayaran selesai.'
                : list.status === 'done'
                  ? `Pembayaran telah ditandai Selesai.${list.proof ? ` Bukti tercatat: ${list.proof}` : ' Tidak ada bukti pembayaran terlampir.'}`
                  : 'PV List dikembalikan ke Admin PV List untuk diperbaiki dan diajukan kembali.'}
          </AlertDescription>
        </Alert>
      </div>
      <aside className="flex flex-col gap-5">
        <ApprovalTracking
          items={list.approvals}
          history={list.history}
          documentNumber={list.number}
          version={list.version}
        />
      </aside>
    </div>
  );
}
