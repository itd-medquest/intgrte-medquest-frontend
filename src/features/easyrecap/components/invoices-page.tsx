'use client';

import type { ReactNode } from 'react';
import { useWorkspace } from '@/components/common/workspace-context';
import { ImportsView } from '../imports/components/imports';

export function InvoicesPage({ children }: { children: ReactNode }) {
  const { branches, canAccess, navigate } = useWorkspace();
  return (
    <>
      <ImportsView
        branches={branches}
        onConfigure={canAccess('settings') ? () => navigate('settings') : undefined}
      />
      {children}
    </>
  );
}
