'use client';

import { RefreshCw, Link2, PencilLine } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { invoiceBatchPath } from '../../routes';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { dateTime } from '@/lib/format';
import type { Row } from '../types';
import type { useInvoiceSync } from '../hooks/use-invoice-sync';

type Sync = ReturnType<typeof useInvoiceSync>;

export function InvoiceSyncStatus({ row }: { row: Row }) {
  const check = row.accurateSync;
  if (!check) return null;
  return (
    <div className="flex max-w-64 flex-col items-start gap-1.5">
      <Badge
        variant={
          check.status === 'MATCHED'
            ? 'success'
            : check.status === 'ERROR'
              ? 'warning'
              : 'destructive'
        }
      >
        {check.status === 'MATCHED'
          ? 'Tersinkron'
          : check.status === 'ERROR'
            ? 'Gagal diperiksa'
            : 'Tidak tersinkron'}
      </Badge>
      {check.status !== 'MATCHED' && (
        <p className="text-xs leading-relaxed text-muted-foreground whitespace-normal">
          {check.message}
        </p>
      )}
      <span className="text-xs text-muted-foreground whitespace-normal">
        Diperiksa {dateTime(check.checkedAt)} WIB
      </span>
    </div>
  );
}

export function InvoiceSyncActions({ row, busy, sync }: { row: Row; busy: boolean; sync: Sync }) {
  const router = useRouter();
  const number = row.candidate.sourceInvoiceNumber || row.candidate.number;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {row.canSyncAccurate && (
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          disabled={busy}
          aria-label={`Sync Accurate ${number}`}
          title={`Sync Accurate ${number}`}
          onClick={() => void sync.check([row])}
        >
          <RefreshCw />
        </Button>
      )}
      {row.accurateSync?.canRelink && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => sync.choose(row, 'relink')}
        >
          <Link2 data-icon="inline-start" /> Hubungkan ulang
        </Button>
      )}
      {row.accurateSync?.canResubmit && (
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label="Edit & kirim ulang"
          title={`Edit & kirim ulang ${number}`}
          disabled={busy}
          onClick={() => sync.choose(row, 'edit')}
        >
          <PencilLine />
        </Button>
      )}
      {row.recoveryBatchId && (
        <Button
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => router.push(`${invoiceBatchPath(row.recoveryBatchId!)}?review=1`)}
        >
          <PencilLine data-icon="inline-start" />
          Lanjutkan draft pemulihan
        </Button>
      )}
    </div>
  );
}

export function InvoiceSyncConfirmation({ sync, busy }: { sync: Sync; busy: boolean }) {
  const selection = sync.selection;
  const relink = selection?.action === 'relink';
  return (
    <AlertDialog
      open={!!selection}
      onOpenChange={(open) => {
        if (!open) sync.close();
      }}
    >
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const target = sync.focusTarget.current?.isConnected
            ? sync.focusTarget.current
            : sync.focusFallback.current;
          if (target?.isConnected) target.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>
            {relink ? 'Hubungkan ulang faktur Accurate?' : 'Buka draft pemulihan faktur?'}
          </AlertDialogTitle>
          <AlertDialogDescription>
            Faktur {selection?.row.candidate.sourceInvoiceNumber || selection?.row.candidate.number}
            .{' '}
            {relink
              ? 'Data faktur yang ditemukan sudah cocok. Referensi intgrte akan memakai ID baru tanpa mengubah isi faktur Accurate. Draft penerimaan tetap disimpan.'
              : 'Pemeriksaan terakhir tidak menemukan faktur di Accurate. Konfirmasi akan membuka draft terpisah agar detail dapat diedit dan diperiksa sebelum dikirim ulang. Batch lama dan riwayat pengiriman tetap disimpan.'}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {sync.dialogError && (
          <Alert variant="destructive">
            <AlertDescription>{sync.dialogError}</AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter className="sm:grid sm:grid-cols-2">
          <AlertDialogCancel disabled={busy}>Batal</AlertDialogCancel>
          <Button type="button" disabled={busy} onClick={() => void sync.resolve()}>
            {busy ? 'Memproses…' : relink ? 'Hubungkan ulang' : 'Buka draft untuk diedit'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
