import { ApprovalVerification } from '@/features/payment-voucher/components/approval-verification';
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ pv?: string | string[] }>;
}) {
  const { token } = await params;
  const { pv } = await searchParams;
  return (
    <ApprovalVerification
      token={token}
      voucherId={Array.isArray(pv) ? '' : pv}
      invalidContext={Array.isArray(pv)}
    />
  );
}
