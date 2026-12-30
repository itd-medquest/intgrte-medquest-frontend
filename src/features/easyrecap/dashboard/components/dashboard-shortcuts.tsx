import {
  ClipboardCheck,
  Files,
  FileText,
  History,
  ListChecks,
  Receipt,
  Settings2,
  Users,
  Wallet,
} from 'lucide-react';
import { useWorkspace } from '@/components/common/workspace-context';
import { Button } from '@/components/ui/button';

const shortcuts = [
  ['pvApprovals', 'Approval PV', ClipboardCheck],
  ['pvPayments', 'Proses Pembayaran', Wallet],
  ['pvRequests', 'Pengajuan PV', Files],
  ['pvLists', 'PV List', ListChecks],
  ['receipts', 'Penerimaan Penjualan', Receipt],
  ['imports', 'Faktur Penjualan', FileText],
  ['users', 'User Management', Users],
  ['settings', 'Settings', Settings2],
  ['audit', 'Audit Log', History],
] as const;

export function DashboardShortcuts({ busy }: { busy: boolean }) {
  const { canAccess, navigate } = useWorkspace();
  const visible = shortcuts.filter(([view]) => canAccess(view));
  if (!visible.length) return null;
  return (
    <div className="heading-actions flex max-w-220 flex-wrap justify-center gap-3 pt-5 mobile:w-full mobile:gap-2">
      {visible.map(([view, title, Icon], index) => {
        const primary = index === 0;
        return (
          <Button
            key={view}
            className={`button inline-flex items-center justify-center whitespace-nowrap ${primary ? 'primary' : 'secondary'}`}
            disabled={busy}
            onClick={() => navigate(view)}
            variant={primary ? 'default' : 'outline'}
          >
            <Icon data-icon="inline-start" />
            {title}
          </Button>
        );
      })}
    </div>
  );
}
