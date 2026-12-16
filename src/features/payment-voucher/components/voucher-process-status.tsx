import { Badge } from '@/components/ui/badge';
import type { PVList } from '../types';

const stages = {
  approval: { label: 'Masuk List', variant: 'info' },
  returned: { label: 'Dikembalikan Finance', variant: 'destructive' },
  processing: { label: 'Pembayaran Diproses', variant: 'warning' },
  done: { label: 'Pembayaran Selesai', variant: 'success' },
} as const;

export function VoucherProcessStatus({ status }: { status?: PVList['status'] }) {
  if (!status || status === 'draft') return null;
  const stage = stages[status];
  return (
    <Badge variant={stage.variant} aria-label={`Proses lanjutan: ${stage.label}`}>
      {stage.label}
    </Badge>
  );
}
