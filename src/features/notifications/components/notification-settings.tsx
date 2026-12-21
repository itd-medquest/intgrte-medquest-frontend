'use client';

import { BellRing } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { useNotificationState } from './notification-provider';

export function NotificationSettings() {
  const { pv } = useNotificationState();
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BellRing className="size-5 text-primary" aria-hidden="true" />
          Persetujuan Payment Voucher
        </CardTitle>
        <CardDescription>
          Terima notifikasi saat giliran Anda menyetujui pengajuan PV atau PV List.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-muted/30 p-4">
          <div className="min-w-0 flex-1 basis-60">
            <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
              Notifikasi perangkat
              <Badge variant={pv.active ? 'success' : 'secondary'}>
                {pv.active ? 'Aktif' : 'Nonaktif'}
              </Badge>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Pop-up tetap muncul saat Anda berpindah tab atau menutup Intgrte. Suara mengikuti
              pengaturan perangkat.
            </p>
          </div>
          <Button
            variant={pv.active ? 'outline' : 'default'}
            disabled={pv.busy || !pv.canEnable}
            onClick={() => void pv.toggle()}
            aria-label={
              pv.active ? 'Nonaktifkan notifikasi perangkat' : 'Aktifkan notifikasi perangkat'
            }
          >
            {pv.busy ? 'Menyimpan…' : pv.active ? 'Nonaktifkan' : 'Aktifkan'}
          </Button>
        </div>
        <p role="status" className="text-xs leading-relaxed text-muted-foreground">
          {pv.error ||
            (!pv.canEnable
              ? 'Notifikasi perangkat belum tersedia di browser atau server ini.'
              : 'Pengaturan hanya berlaku di browser ini. Notifikasi di lonceng Intgrte tetap tersedia.')}
        </p>
      </CardContent>
    </Card>
  );
}
