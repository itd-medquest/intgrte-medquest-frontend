import { Badge } from '@/components/ui/badge';
import type { PurchaseSync } from '../purchase-types';
const labels = {
  needs_review: { label: 'Belum disinkron', variant: 'outline' },
  queued: { label: 'Dalam proses', variant: 'info' },
  processing: { label: 'Dalam proses', variant: 'info' },
  failed: { label: 'Gagal sinkron', variant: 'destructive' },
  uncertain: { label: 'Perlu diperiksa', variant: 'warning' },
  synced: { label: 'Berhasil', variant: 'success' },
} as const;
export function PurchaseSyncBadge({ sync }: { sync?: PurchaseSync }) {
  const stage = labels[sync?.status ?? 'needs_review'];
  return (
    <Badge variant={stage.variant} aria-label={`Sinkronisasi Accurate: ${stage.label}`}>
      Accurate: {stage.label}
    </Badge>
  );
}
