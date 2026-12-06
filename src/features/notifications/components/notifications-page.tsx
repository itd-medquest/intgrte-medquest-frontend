'use client';

import { canAccessView } from '@/lib/workspace-navigation';
import { useWorkspace } from '@/components/common/workspace-context';
import { NotificationsView } from './notifications';

export function NotificationsPage() {
  const { actor, openInvoice } = useWorkspace();
  if (!canAccessView(actor, 'imports', 'recap'))
    return (
      <p className="text-sm text-muted-foreground">
        Tidak ada notifikasi untuk menu yang dapat Anda akses.
      </p>
    );
  return <NotificationsView actorId={actor.id} onInvoice={openInvoice} />;
}
