'use client';

import { useState } from 'react';
import { Modal } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { money } from '@/lib/format';
import { saveRedemptions } from '../services/imports.service';
import { isFreeConsultation } from '../utils/redemption';
import type { Batch, Row } from '../types';

export function ImportRedemptionDialog({
  batch,
  itemId,
  row,
  onClose,
  onSaved,
}: {
  batch: Batch;
  itemId: string;
  row: Row;
  onClose: () => void;
  onSaved: (batch: Batch) => void;
}) {
  const invoice = row.candidate;
  const [selected, setSelected] = useState(
    () =>
      new Set(
        invoice.items.filter((item) => item.redeemed || item.id === itemId).map((item) => item.id),
      ),
  );
  const choices = [...invoice.items].sort(
    (a, b) => Number(b.id === itemId) - Number(a.id === itemId),
  );
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isPackage = !!invoice.packageName || !!invoice.packageParents?.length;
  const source = invoice.difference?.source ?? invoice;
  const target = source.subtotal + source.tax - source.total;
  const amount = invoice.items.reduce(
    (sum, item) => sum + (selected.has(item.id) ? item.quantity * item.unitPrice : 0),
    0,
  );
  const gross = invoice.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const valid = reason.trim().length >= 5;

  async function save() {
    if (!valid || saving) return;
    setSaving(true);
    setError('');
    try {
      onSaved(
        await saveRedemptions(batch.id, row.id, {
          version: batch.version,
          itemIds: [...selected],
          reason: reason.trim(),
        }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Status Redeemed gagal disimpan.');
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Atur Redeemed"
      onClose={() => {
        if (!saving) onClose();
      }}
      className="w-[min(600px,calc(100vw-2rem))]"
    >
      <div className="flex flex-col gap-4 p-5 mobile:p-4">
        <p className="m-0 text-sm text-muted-foreground">
          Cocokkan dengan PDF {invoice.number}. Centang layanan yang memakai benefit paket. Hapus
          centang untuk membatalkan Redeemed. Pilihan berlaku untuk seluruh kuantitas baris.
        </p>
        <div
          role="group"
          aria-label="Item Redeemed"
          className="intgrte-scrollbar max-h-[32dvh] overflow-y-auto rounded-xl border border-border divide-y divide-border"
        >
          {choices.map((item) => (
            <label
              key={item.id}
              className="flex !flex-row cursor-pointer items-center gap-3 px-4 py-3 text-sm hover:bg-muted has-[[data-state=checked]]:bg-secondary"
            >
              <Checkbox
                aria-label={item.name}
                checked={selected.has(item.id)}
                disabled={saving || (isFreeConsultation(item) && !selected.has(item.id))}
                onCheckedChange={(checked) => {
                  const next = new Set(selected);
                  if (checked === true) next.add(item.id);
                  else next.delete(item.id);
                  setSelected(next);
                  setError('');
                }}
              />
              <span className="min-w-0 flex-1 wrap-anywhere">
                {item.name} × {item.quantity}
                {item.redemptionNote && (
                  <span className="block text-xs text-muted-foreground">{item.redemptionNote}</span>
                )}
              </span>
              <span className="shrink-0 tabular-nums">{money(item.quantity * item.unitPrice)}</span>
            </label>
          ))}
        </div>
        <div aria-live="polite" className="flex flex-col gap-1 text-sm tabular-nums">
          <div className="flex justify-between gap-2">
            <span>Nilai redeem dari PDF</span>
            <strong>{money(target)}</strong>
          </div>
          <div className="flex justify-between gap-2">
            <span>Dipilih ({selected.size} item)</span>
            <strong>{money(amount)}</strong>
          </div>
          {!isPackage && gross !== invoice.sourceSubtotalBeforeDiscount ? (
            <span className="text-destructive">
              Harga awal berbeda dari PDF. Pilihan tetap bisa disimpan.
            </span>
          ) : (
            amount !== target && (
              <span className="text-destructive">
                Selisih {money(Math.abs(target - amount))}. Pilihan tetap bisa disimpan.
              </span>
            )
          )}
        </div>
        <p className="m-0 text-sm text-muted-foreground">
          Item Redeemed tidak dikirim ke Accurate.{' '}
          {isPackage
            ? 'Diskon dan pajak per layanan dipertahankan. Jika rincian draft lama masih cocok dengan riwayat, penyimpanan akan memulihkan nilai sebelum Redeemed.'
            : 'Diskon dan pajak akan dihitung ulang secara proporsional untuk item lain.'}{' '}
          Periksa kembali invoice setelah menyimpan.
        </p>
        <Field>
          <FieldLabel htmlFor="redeem-note">Alasan koreksi</FieldLabel>
          <Textarea
            id="redeem-note"
            maxLength={500}
            disabled={saving}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Tuliskan keterangan paket sesuai PDF (minimal 5 karakter)"
          />
        </Field>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            Batal
          </Button>
          <Button type="button" disabled={!valid || saving} onClick={save}>
            {saving ? 'Menyimpan…' : 'Simpan Redeemed'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
