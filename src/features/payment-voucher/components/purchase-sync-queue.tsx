import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
} from '@/components/ui/table';
import mobile from './payment-voucher-mobile.module.css';
import { PurchaseSyncBadge } from './purchase-sync-badge';
import type { Voucher } from '../types';
export function PurchaseSyncQueue({
  vouchers,
  onOpen,
}: {
  vouchers: Voucher[];
  onOpen: (id: string) => void;
}) {
  if (!vouchers.length) return null;
  return (
    <Card aria-label="Sinkronisasi Faktur Pembelian">
      <CardHeader>
        <div>
          <CardTitle>Sinkronisasi Faktur Pembelian</CardTitle>
          <CardDescription>
            PV sudah disetujui Direktur. Checked by dapat melengkapi data Accurate atau memeriksa
            pengiriman yang belum berhasil.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <div className="intgrte-scrollbar overflow-auto">
          <Table className={mobile.sync}>
            <TableHeader>
              <TableRow>
                <TableHead>PV / Vendor</TableHead>
                <TableHead>No. Faktur</TableHead>
                <TableHead>Sinkronisasi Accurate</TableHead>
                <TableHead>
                  <span className="sr-only">Aksi</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vouchers.map((voucher) => (
                <TableRow key={voucher.id}>
                  <TableCell>
                    <strong className="block">{voucher.number}</strong>
                    <span className="text-xs text-muted-foreground">{voucher.vendor}</span>
                  </TableCell>
                  <TableCell>
                    <span className="hidden mobile:inline">No. Faktur · </span>
                    {voucher.invoiceNumber}
                  </TableCell>
                  <TableCell>
                    <PurchaseSyncBadge sync={voucher.purchaseSync} />
                  </TableCell>
                  <TableCell>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onOpen(voucher.id)}
                    >
                      Periksa Accurate
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
