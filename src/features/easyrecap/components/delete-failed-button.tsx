'use client';
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  previewDeletion,
  confirmDeletion,
  type DeletionTarget,
  type DeletionPreview,
  type DeletionResult,
} from '../services/failed-deletion';

export function DeleteFailedButton({
  target,
  label,
  disabled,
  onDeleted,
}: {
  target: DeletionTarget;
  label: string;
  disabled?: boolean;
  onDeleted: (result: DeletionResult) => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<DeletionPreview | null>(null);
  const [batch, setBatch] = useState(false);
  const [error, setError] = useState('');
  const invoice = target.kind === 'imports';
  const name = invoice ? 'faktur' : 'penerimaan';
  async function preview(all: boolean) {
    setError('');
    setPlan(null);
    setBusy(true);
    setBatch(all);
    try {
      setPlan(await previewDeletion(target, all));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memeriksa data.');
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!plan || busy) return;
    setBusy(true);
    try {
      const result = await confirmDeletion(target, batch, plan.token);
      setPlan(null);
      await onDeleted(result);
      setOpen(false);
    } catch (e) {
      setPlan(null);
      setError(e instanceof Error ? e.message : 'Muat ulang untuk memeriksa hasil penghapusan.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <AlertDialog
      open={open}
      onOpenChange={(value) => {
        if (busy) return;
        setOpen(value);
        if (value) void preview(invoice && !target.rowId);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button
          variant="destructive"
          size="icon-sm"
          disabled={disabled}
          aria-label={`Hapus ${name} gagal ${label}`}
          title={`Hapus ${name} gagal`}
        >
          <Trash2 />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>
            Hapus {name} gagal{batch ? ' dalam batch ini' : ''}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            Data gagal atau perlu diperiksa yang tercantum akan dihapus permanen dari Intgrte.
            Dokumen sumber, catatan audit, dan transaksi di Accurate tetap tersimpan.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {plan && (
          <>
            {!invoice && plan.batchId && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void preview(!batch)}
              >
                {batch
                  ? 'Pilih satu penerimaan saja'
                  : `Pilih semua yang gagal di batch ${plan.batchId.slice(0, 8)}`}
              </Button>
            )}
            <div className="rounded-xl border p-3 text-sm">
              <strong>
                {plan.numbers.length} {name} akan dihapus
              </strong>
              <ul className="mt-2 max-h-36 overflow-y-auto text-muted-foreground">
                {plan.numbers.map((number, i) => (
                  <li key={i} className="wrap-anywhere">
                    {number}
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-sm text-muted-foreground">
              Data yang berhasil atau sedang diproses tidak dihapus.{' '}
              {invoice && 'Referensi duplikat faktur yang sama di batch lain juga dilepas. '}
              Periksa Accurate sebelum mengirim ulang agar transaksi tidak ganda.
            </p>
          </>
        )}
        {busy && !plan && !error && <p role="status">Memeriksa data…</p>}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Batal</AlertDialogCancel>
          <Button variant="destructive" disabled={busy || !plan} onClick={() => void remove()}>
            <Trash2 />
            {busy && plan ? 'Menghapus…' : 'Ya, hapus permanen'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
