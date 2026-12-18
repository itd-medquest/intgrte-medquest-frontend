'use client';

import { useRouter } from 'next/navigation';
import { useWorkspace } from '@/components/common/workspace-context';
import { accessibleHome } from '@/lib/workspace-navigation';
import { CommandComingSoon } from './command-coming-soon';

export function CommandDashboardPage() {
  const router = useRouter();
  const { actor } = useWorkspace();
  const home =
    actor.access?.some((grant) => grant.workspace === 'recap') === false
      ? null
      : accessibleHome(actor, 'recap');
  return (
    <CommandComingSoon
      onDashboard={home?.startsWith('/easyrecap/') ? () => router.push(home) : undefined}
    />
  );
}
