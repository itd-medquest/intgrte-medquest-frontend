'use client';
import { useRef, useState } from 'react';
import { Link2, PencilLine, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { dateTime } from '@/lib/format';
import type { ReceiptAccurateCheck, ReceiptDraft } from '../types';
import { resolveAccurateReceipt } from '../services/receipt-sync.service';

export function ReceiptSyncBadge({ check }: { check: ReceiptAccurateCheck }) {
  return (
    <div className="flex max-w-72 flex-col items-start gap-1.5 whitespace-normal">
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
        <p className="text-xs leading-relaxed text-muted-foreground">{check.message}</p>
      )}
      <span className="text-xs text-muted-foreground">
        Diperiksa {dateTime(check.checkedAt)} WIB
      </span>
    </div>
  );
}

export function ReceiptSyncControls({
  label,
  check,
  canSync,
  disabled,
  onSync,
  onUpdated,
  onEdit,
}: {
  label: string;
  check?: ReceiptAccurateCheck | null;
  canSync: boolean;
  disabled?: boolean;
  onSync: () => Promise<void>;
  onUpdated: () => Promise<void>;
  onEdit?: (draft: ReceiptDraft) => void;
}) {
  const [action, setAction] = useState<'relink' | 'edit' | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const trigger = useRef<HTMLButtonElement | null>(null);
  async function resolve() {
    if (!check || !action || busy) return;
    setBusy(true);
    setError('');
    try {
      const draft = await resolveAccurateReceipt(check, action);
      setAction(null);
      await onUpdated();
      if (action === 'edit') onEdit?.(draft);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Penerimaan belum dapat diperbarui. Jalankan Sync kembali.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {canSync && (
          <Button
            variant="outline"
            size="icon-sm"
            disabled={disabled || busy}
            aria-label={`Sync Accurate ${label}`}
            title={`Sync Accurate ${label}`}
            onClick={() => void onSync()}
          >
            <RefreshCw />
          </Button>
        )}
        {check?.canRelink && (
          <Button
            variant="outline"
            size="sm"
            disabled={disabled || busy}
            onClick={(event) => {
              trigger.current = event.currentTarget;
              setError('');
              setAction('relink');
            }}
          >
            <Link2 data-icon="inline-start" />
            Hubungkan ulang
          </Button>
        )}
        {check?.canEdit && (
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Edit & kirim ulang"
            title={`Edit & kirim ulang ${label}`}
            disabled={disabled || busy}
            onClick={(event) => {
              trigger.current = event.currentTarget;
              setError('');
              setAction('edit');
            }}
          >
            <PencilLine />
          </Button>
        )}
      </div>
      <AlertDialog
        open={action !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setAction(null);
        }}
      >
        <AlertDialogContent
          onEscapeKeyDown={(event) => {
            if (busy) event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            if (trigger.current?.isConnected) {
              event.preventDefault();
              trigger.current.focus();
            }
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {action === 'relink'
                ? 'Hubungkan ulang penerimaan Accurate?'
                : 'Buka draft pemulihan penerimaan?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Penerimaan {label}.{' '}
              {action === 'relink'
                ? 'Data pengganti telah cocok. Referensi akan memakai ID baru tanpa membuat transaksi baru di Accurate.'
                : 'Keberadaan penerimaan akan diperiksa ulang. Jika sudah hilang, detail bisa diedit pada draft. Pengiriman dilakukan setelah Anda menyimpan dan mengonfirmasi kembali.'}{' '}
              Riwayat sebelumnya tetap disimpan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Batal</AlertDialogCancel>
            <Button disabled={busy} onClick={() => void resolve()}>
              {busy
                ? 'Memeriksa…'
                : action === 'relink'
                  ? 'Hubungkan ulang'
                  : 'Buka draft untuk diedit'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
