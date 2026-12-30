'use client';
import { PVHelp } from './pv-help';
import { useState } from 'react';
import { Modal } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import type { Voucher } from '../types';
import type { FundingBank } from '../lib/list-document';
import { totalsLabel } from '../lib/currency';
import { PVListSelector } from './pv-list-selector';

export function PVListPicker({
  bank,
  vouchers,
  capacity,
  onClose,
  onSave,
}: {
  bank: FundingBank;
  vouchers: Voucher[];
  capacity: number;
  onClose: () => void;
  onSave: (ids: string[]) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState('');
  return (
    <Modal
      titleAction={<PVHelp guide="picker" />}
      title={`Tambah PV ke ${bank}`}
      onClose={onClose}
      className="flex max-h-[90dvh] w-[min(1200px,calc(100vw-2rem))] flex-col overflow-hidden"
    >
      <div className="intgrte-scrollbar flex min-h-0 flex-1 flex-col gap-4 overflow-auto p-5 mobile:p-3">
        <p className="m-0 text-sm text-muted-foreground">
          PV yang sudah masuk tabel BCA/BNI tidak ditampilkan di sini. Pilihan baru masuk tabel{' '}
          {bank} setelah menekan Simpan.
        </p>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <PVListSelector
          vouchers={vouchers}
          selected={selected}
          onSelect={(ids) => {
            if (ids.length > capacity) {
              setError(
                `Daftar ini masih dapat menampung ${capacity} PV. Maksimal 100 PV per daftar.`,
              );
              return;
            }
            setSelected(ids);
            setError('');
          }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border bg-popover p-5 mobile:p-3 mobile:gap-2">
        <span className="text-sm tabular-nums">
          {selected.length} PV ·{' '}
          {totalsLabel(vouchers.filter((voucher) => selected.includes(voucher.id)))}
        </span>
        <div className="ml-auto flex gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button
            type="button"
            disabled={!selected.length}
            data-pv-add=""
            onClick={() => onSave(selected)}
          >
            Simpan
          </Button>
        </div>
      </div>
    </Modal>
  );
}
