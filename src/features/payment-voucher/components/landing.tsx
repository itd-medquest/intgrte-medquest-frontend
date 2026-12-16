'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useWorkspace } from '@/components/common/workspace-context';
import { Skeleton } from '@/components/ui/skeleton';
import { hasPVAccess } from '../lib/assignments';
import { pvViews } from '../types';
const paths = ['pengajuan', 'pv-list', 'proses-pembayaran', 'approval'];
export function PaymentVoucherLanding() {
  const { actor } = useWorkspace();
  const router = useRouter();
  useEffect(() => {
    const index = pvViews.findIndex((view) => hasPVAccess(actor, view));
    if (index >= 0) router.replace(`/easyrecap/payment-voucher/${paths[index]}`);
  }, [actor, router]);
  return <Skeleton className="h-64" />;
}
