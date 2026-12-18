'use client';

import type { ReactNode } from 'react';
import { Clock3, Layers3 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { dateOnly } from '@/lib/format';
import { currencyPrefix, currencyTotals, pvMoney } from '../lib/currency';
import { roleNames, type Person, type PVList, type Voucher } from '../types';

export function PVListSummary({
  list,
  vouchers,
  companyName,
  status,
  approvalPerson,
  actions,
}: {
  list: PVList;
  vouchers: Voucher[];
  companyName?: string;
  status: ReactNode;
  approvalPerson?: Person;
  actions?: ReactNode;
}) {
  const totals = currencyTotals(vouchers).filter(({ total }) => total !== 0);
  if (!totals.length) totals.push({ currency: 'IDR', total: 0 });
  return (
    <Card role="region" aria-labelledby="pv-list-summary-title">
      <CardHeader className="flex-wrap gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground"
            aria-hidden="true"
          >
            <Layers3 className="size-5" />
          </span>
          <div className="min-w-0">
            <CardTitle id="pv-list-summary-title">Rincian PV List</CardTitle>
            <CardDescription className="break-words">{companyName}</CardDescription>
          </div>
        </div>
        {status}
      </CardHeader>
      <CardContent className="grid gap-5 pb-5 md:grid-cols-[minmax(0,1fr)_minmax(240px,0.8fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <dl className="m-0 grid grid-cols-2 gap-x-5 gap-y-4">
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">Admin PV List</dt>
              <dd className="m-0 mt-1.5 break-words font-medium">{list.checkedBy}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Tanggal dibuat</dt>
              <dd className="m-0 mt-1.5 font-medium">
                <time dateTime={list.createdAt}>{dateOnly(list.createdAt)}</time>
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap items-center gap-2" aria-label="Jumlah PV per bank">
            <span className="mr-1 text-sm font-medium">{vouchers.length} PV dalam daftar</span>
            {(['BCA', 'BNI'] as const).map((bank) => {
              const count = vouchers.filter(
                (voucher) => list.fundingBanks?.[voucher.id] === bank,
              ).length;
              return count > 0 ? (
                <Badge key={bank} variant="outline">
                  {bank}: {count} PV
                </Badge>
              ) : null;
            })}
          </div>
          {list.notes && (
            <div className="min-w-0">
              <p className="m-0 text-xs text-muted-foreground">Catatan Finance</p>
              <p className="m-0 mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed">
                {list.notes}
              </p>
            </div>
          )}
        </div>
        <div
          className="flex min-w-0 flex-col justify-center gap-3 rounded-xl bg-muted/50 p-4"
          aria-label="Total daftar pembayaran"
        >
          <p className="m-0 text-xs text-muted-foreground">Total daftar pembayaran</p>
          <dl className="m-0 flex flex-col gap-2">
            {totals.map(({ currency, total }) => (
              <div
                key={currency}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
              >
                <dt className="text-xs text-muted-foreground">{currencyPrefix(currency)}</dt>
                <dd className="m-0 break-words text-right text-2xl font-semibold tracking-tight tabular-nums">
                  {pvMoney(total, currency)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </CardContent>
      {actions && (
        <CardFooter className="flex-wrap justify-between gap-4">
          {approvalPerson && (
            <div className="flex min-w-0 items-center gap-3">
              <Clock3 className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="min-w-0">
                <p className="m-0 text-sm font-medium">Menunggu keputusan Anda</p>
                <p className="m-0 mt-1 break-words text-xs text-muted-foreground">
                  {approvalPerson.name} / {roleNames[approvalPerson.role]}
                </p>
              </div>
            </div>
          )}
          <div className="ml-auto grid w-full gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-end">
            {actions}
          </div>
        </CardFooter>
      )}
    </Card>
  );
}
