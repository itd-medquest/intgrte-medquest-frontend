import type { ReactNode } from 'react';
import { PaymentVoucherProvider } from '@/features/payment-voucher/hooks/use-payment-voucher';
export default function Layout({ children }: { children: ReactNode }) {
  return <PaymentVoucherProvider>{children}</PaymentVoucherProvider>;
}
