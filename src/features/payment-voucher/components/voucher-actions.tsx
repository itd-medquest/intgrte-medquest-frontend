'use client';
import { PVHelp } from './pv-help';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui';
import { usePaymentVoucher } from '../hooks/use-payment-voucher';
import { deletePVDraft } from '../services/payment-voucher-api';
import type { Voucher } from '../types';
import { VoucherDocument } from './voucher-document';
import styles from './voucher-actions.module.css';

export function DeleteDraft({ voucher }: { voucher: Voucher }) {
  const { directory, mutate, saving } = usePaymentVoucher();
  const [command, setCommand] = useState<string>();
  const [error, setError] = useState('');
  if (
    voucher.status !== 'draft' ||
    !directory.some(
      (person) =>
        person.role === 'requester' &&
        person.id === voucher.requesterId &&
        person.companyIds.includes(voucher.companyId),
    )
  )
    return null;
  async function remove() {
    if (!command || saving) return;
    try {
      await mutate(() => deletePVDraft(voucher.id, voucher.version, command));
      setCommand(undefined);
      toast.success('Draft pengajuan PV dihapus.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Draft gagal dihapus.');
    }
  }
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Hapus draft"
        title="Hapus draft"
        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={() => {
          setError('');
          setCommand(crypto.randomUUID());
        }}
      >
        <Trash2 />
      </Button>
      {command && (
        <Modal
          titleAction={<PVHelp guide="remove" />}
          destructive
          title="Hapus draft pengajuan PV?"
          onClose={() => {
            if (!saving) setCommand(undefined);
          }}
        >
          <div className="space-y-4 p-5">
            <p className="wrap-anywhere text-sm">
              Draft <strong>{voucher.number}</strong> akan dihapus dari daftar pengajuan. Tindakan
              ini tidak dapat dibatalkan.
            </p>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" disabled={saving} onClick={() => setCommand(undefined)}>
                Batal
              </Button>
              <Button variant="destructive" disabled={saving} data-pv-delete="" onClick={remove}>
                Hapus draft
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

export function PrintVoucher({
  voucher,
  iconOnly = false,
}: {
  voucher: Voucher;
  iconOnly?: boolean;
}) {
  const { state } = usePaymentVoucher();
  const [printing, setPrinting] = useState(false);
  const paper = useRef<HTMLDivElement>(null);
  const status =
    voucher.payment?.status ??
    state.lists.find((list) => list.voucherIds.includes(voucher.id))?.status;
  const allowed = voucher.status === 'ready' && status === 'done';
  useEffect(() => {
    const root = paper.current;
    if (!printing || !allowed || !root) return;
    let active = true;
    const observer = new MutationObserver(whenReady);
    const timeout = window.setTimeout(() => {
      active = false;
      setPrinting(false);
      toast.error('Tanda tangan belum siap dicetak. Coba lagi.');
    }, 15000);
    function whenReady() {
      if (!root || root.querySelector('[data-pending-qr]')) return;
      observer.disconnect();
      void Promise.all([
        document.fonts.ready,
        ...Array.from(root.querySelectorAll('img'), (img) => img.decode()),
      ])
        .then(() => {
          if (!active) return;
          window.clearTimeout(timeout);
          window.print();
        })
        .catch(() => {
          if (active) toast.error('Dokumen belum dapat dicetak. Coba lagi.');
        })
        .finally(() => {
          if (active) setPrinting(false);
        });
    }
    observer.observe(root, { childList: true, subtree: true });
    whenReady();
    return () => {
      active = false;
      observer.disconnect();
      window.clearTimeout(timeout);
    };
  }, [printing, allowed]);
  if (!allowed) return null;
  return (
    <>
      <Button
        variant={iconOnly ? 'ghost' : 'outline'}
        size={iconOnly ? 'icon' : 'sm'}
        aria-label={printing ? 'Menyiapkan…' : 'Cetak PV'}
        title={iconOnly ? 'Cetak PV' : undefined}
        disabled={printing}
        onClick={() => setPrinting(true)}
      >
        <Printer />
        {!iconOnly && (printing ? 'Menyiapkan…' : 'Cetak PV')}
      </Button>
      {printing &&
        createPortal(
          <div ref={paper} aria-hidden="true" className={styles.printSheet}>
            <VoucherDocument voucher={voucher} showSummary={false} showDifference={false} />
          </div>,
          document.body,
        )}
    </>
  );
}
