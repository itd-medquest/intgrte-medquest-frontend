'use client';
import { PVHelp } from './pv-help';
import { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/cn';
import { voucherTitle } from '../lib/workflow-view';
import type { Voucher } from '../types';
import { PrintVoucher } from './voucher-actions';
import { VoucherDocument } from './voucher-document';
import styles from './voucher-preview-dialog.module.css';

export function VoucherPreviewDialog({
  voucher,
  trigger,
  onClosed,
}: {
  voucher: Voucher;
  trigger: HTMLButtonElement;
  onClosed: () => void;
}) {
  const [open, setOpen] = useState(true);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className={styles.content}
        showCloseButton={false}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (trigger.isConnected) trigger.focus({ preventScroll: true });
          onClosed();
        }}
      >
        <DialogHeader className="flex shrink-0 flex-row flex-wrap items-center justify-between gap-2 border-b px-6 py-4 mobile:px-4">
          <div className="flex min-w-0 items-center gap-1">
            <DialogTitle className="min-w-0 wrap-anywhere">{voucherTitle(voucher)}</DialogTitle>
            <PVHelp guide="peek" />
          </div>
          <PrintVoucher voucher={voucher} />
          <DialogClose asChild>
            <Button type="button" variant="ghost" size="icon" aria-label="Tutup">
              <X data-icon="inline-start" />
            </Button>
          </DialogClose>
        </DialogHeader>
        <DialogDescription className="sr-only">
          Pratinjau Payment Voucher beserta rincian dan tanda tangannya.
        </DialogDescription>
        <div className={cn(styles.body, 'intgrte-scrollbar')}>
          <VoucherDocument voucher={voucher} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
