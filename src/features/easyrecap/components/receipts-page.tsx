'use client';

import type { ReactNode } from 'react';
import { useWorkspace } from '@/components/common/workspace-context';
import { ReceiptsView } from '../receipts/components/receipts';

export function ReceiptsPage({ children }: { children: ReactNode }) {
  const { branches, canAccess, navigate, openInvoice } = useWorkspace();
  return (
    <>
      <ReceiptsView
        branches={branches}
        canConfigureAccounts={canAccess('settings')}
        onConfigure={canAccess('settings') ? () => navigate('settings') : undefined}
        onInvoice={canAccess('imports') ? (id) => void openInvoice({ id }) : undefined}
      />
      {children}
    </>
  );
}
