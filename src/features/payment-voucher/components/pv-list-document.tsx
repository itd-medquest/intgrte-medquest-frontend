'use client';
import { Fragment, type ReactNode } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableFooter,
} from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { dateOnly } from '@/lib/format';
import type { PVList, Voucher } from '../types';
import { currencyLabels, currencyOf, currencyPrefix, currencyTotals, pvMoney } from '../lib/currency';
import {
  fundingBanks,
  paymentGroups,
  pvApprovalDate,
  type FundingBank,
} from '../lib/list-document';
import { SignatureCell } from './voucher-document';
import { approvalPICNames } from '../lib/workflow-view';

export function PVListDocument({
  list,
  vouchers,
  onVoucher,
  onAdd,
  onRemove,
  children,
}: {
  list: PVList;
  vouchers: Voucher[];
  onVoucher?: (voucher: Voucher, trigger: HTMLButtonElement) => void;
  onAdd?: (bank: FundingBank) => void;
  onRemove?: (voucher: Voucher) => void;
  children?: ReactNode;
}) {
  const unassigned = vouchers.some((voucher) => !list.fundingBanks?.[voucher.id]);
  return (
    <div className="flex min-w-0 flex-col gap-5" aria-label="Dokumen PV List">
      {unassigned && (
        <Alert variant="warning">
          <AlertDescription>
            Bank sumber belum ditentukan untuk beberapa PV.
            {onRemove &&
              ' Hapus PV dari bagian Belum ditentukan, lalu tambahkan kembali melalui tombol Tambah PV di tabel BCA atau BNI.'}
          </AlertDescription>
        </Alert>
      )}
      {[...fundingBanks, ...(unassigned ? ['unassigned' as const] : [])].map((bank) => {
        const groups = paymentGroups(vouchers, list, bank);
        const rows = groups.flatMap((group) => group.rows);
        let number = 0;
        return (
          <Card key={bank} className="min-w-0 overflow-hidden">
            <CardHeader>
              <CardTitle>
                {bank === 'unassigned'
                  ? 'Bank sumber belum ditentukan'
                  : `Pembayaran melalui ${bank}`}
              </CardTitle>
              {onAdd && bank !== 'unassigned' && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Tambah PV ke ${bank}`}
                  onClick={() => onAdd(bank)}
                >
                  <Plus data-icon="inline-start" />
                  Tambah PV
                </Button>
              )}
            </CardHeader>
            <CardContent className="px-0 pb-0">
              <div className="overflow-x-auto">
                <Table aria-label={`PV List ${bank}`} className="min-w-[1300px]">
                  <TableHeader>
                    <TableRow>
                      {[
                        'No.',
                        'Tanggal PV',
                        'No. PV',
                        'Paid To',
                        'Keterangan',
                        'Nominal',
                        'Total',
                        'No. rekening',
                        'Bank tujuan',
                        'Atas nama',
                        ...(onVoucher || onRemove ? ['Aksi'] : []),
                      ].map((label) => (
                        <TableHead
                          key={label}
                          className={label === 'Aksi' ? 'sticky right-0 bg-popover' : undefined}
                        >
                          {label}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {groups.map((group) => (
                      <Fragment key={group.rows[0].id}>
                        {group.rows.map((voucher, index) => {
                          const approvedAt = pvApprovalDate(voucher);
                          return (
                            <TableRow key={voucher.id}>
                              <TableCell>{++number}</TableCell>
                              <TableCell className="whitespace-nowrap">
                                {approvedAt ? dateOnly(approvedAt) : '—'}
                              </TableCell>
                              <TableCell className="whitespace-nowrap font-medium">
                                {voucher.number}
                              </TableCell>
                              <TableCell>{voucher.paidTo?.name || voucher.vendor}</TableCell>
                              <TableCell className="min-w-64 whitespace-pre-line text-xs leading-relaxed">
                                {voucher.description || '—'}
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-right tabular-nums">
                                {pvMoney(voucher.total, currencyOf(voucher))}
                              </TableCell>
                              {index === 0 && (
                                <TableCell
                                  rowSpan={group.rows.length}
                                  className="whitespace-nowrap text-right font-semibold tabular-nums"
                                >
                                  {pvMoney(group.total, group.currency)}
                                </TableCell>
                              )}
                              <TableCell className="whitespace-nowrap">
                                {voucher.paidTo?.accountNumber || '—'}
                              </TableCell>
                              <TableCell>{voucher.paidTo?.bank || '—'}</TableCell>
                              <TableCell>{voucher.paidTo?.name || '—'}</TableCell>
                              {(onVoucher || onRemove) && (
                                <TableCell className="sticky right-0 bg-popover">
                                  <div className="flex items-center gap-2">
                                    {onVoucher && (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={(event) => onVoucher(voucher, event.currentTarget)}
                                      >
                                        Lihat PV
                                      </Button>
                                    )}
                                    {onRemove && (
                                      <Button
                                        type="button"
                                        variant="destructive"
                                        size="icon-sm"
                                        aria-label={`Hapus ${voucher.number} dari ${bank}`}
                                        onClick={() => onRemove(voucher)}
                                      >
                                        <Trash2 />
                                      </Button>
                                    )}
                                  </div>
                                </TableCell>
                              )}
                            </TableRow>
                          );
                        })}
                      </Fragment>
                    ))}
                    {!rows.length && (
                      <TableRow>
                        <TableCell
                          colSpan={onVoucher || onRemove ? 11 : 10}
                          className="py-8 text-center text-muted-foreground"
                        >
                          Belum ada PV pada bank sumber ini.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                  <TableFooter>
                    {currencyTotals(rows).map(({ currency, total }) => (
                      <TableRow key={currency}>
                        <TableCell colSpan={5}>
                          Total {currencyLabels[currency]} ({currencyPrefix(currency)})
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right tabular-nums">
                          {pvMoney(total, currency)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right tabular-nums">
                          {pvMoney(total, currency)}
                        </TableCell>
                        <TableCell colSpan={onVoucher || onRemove ? 4 : 3} />
                      </TableRow>
                    ))}
                  </TableFooter>
                </Table>
              </div>
            </CardContent>
          </Card>
        );
      })}
      {children}
      <Card>
        <CardHeader>
          <CardTitle>Persetujuan PV List</CardTitle>
        </CardHeader>
        <CardContent className="pb-5">
          <div className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-xl border border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {(['finance', 'services', 'director'] as const).map((role) => {
              const approval = list.approvals.find((item) => item.role === role);
              const label = {
                finance: 'Prepared By',
                services: 'Acknowledge By',
                director: 'Approved By',
              }[role];
              return (
                <div key={role} className="flex min-w-0 flex-col" aria-label={label}>
                  <div className="border-b border-border p-3 text-center">
                    <strong className="block text-sm">{label}</strong>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {approval
                        ? approvalPICNames(approval) || 'PIC sesuai penugasan PT'
                        : 'PIC sesuai penugasan PT'}
                    </span>
                  </div>
                  <SignatureCell
                    approval={approval}
                    label={label}
                    documentNumber={list.number}
                    version={list.version}
                    voucherId=""
                    listSignature={false}
                  />
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
