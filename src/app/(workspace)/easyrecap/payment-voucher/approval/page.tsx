import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { PaymentVoucherPage } from '@/features/payment-voucher/components/payment-voucher-page';
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <PaymentVoucherPage view="pvApprovals" />
    </Suspense>
  );
}
