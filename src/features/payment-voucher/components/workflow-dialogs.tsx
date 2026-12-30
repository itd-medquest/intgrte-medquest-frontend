'use client';
import { PVHelp } from './pv-help';
import { moduleTitles } from '../purchase-types';
import { approvalJobTitle, approvalTitleRoles, voucherJobTitles } from '../lib/approval-title';
import { useRef, useState } from 'react';
import { Check, Send } from 'lucide-react';
import { Modal } from '@/components/ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { usePaymentVoucher } from '../hooks/use-payment-voucher';
import { decidePV, completePV, uploadPaymentProof } from '../services/payment-voucher-api';
import { roleNames, type BusinessRole, type PVList, type Signature } from '../types';
import { SignatureInput } from './signature-input';
import { EmployeeCodeModal } from '@/features/auth/components/employee-code-modal';
import { useEmployeeCodeGate } from '@/features/auth/hooks/use-employee-code-gate';

export function DecisionDialog({
  id,
  kind,
  returning,
  role,
  onClose,
}: {
  id: string;
  kind: 'voucher' | 'list';
  returning: boolean;
  role: BusinessRole;
  onClose: () => void;
}) {
  const { directory, mutate, saving, state: initial } = usePaymentVoucher();
  const document = (kind === 'voucher' ? initial.vouchers : initial.lists).find(
    (item) => item.id === id,
  );
  const person = directory.find(
    (person) =>
      person.role === role && !!document && person.companyIds.includes(document.companyId),
  );
  const commandId = useRef(crypto.randomUUID());
  const [version] = useState(
    () =>
      (kind === 'voucher' ? initial.vouchers : initial.lists).find((item) => item.id === id)
        ?.version,
  );
  const [signature, setSignature] = useState<Signature>({ method: 'qr' });
  const [purchaseRevision] = useState(() =>
    kind === 'voucher' &&
    role === 'checker' &&
    document &&
    'purchaseReview' in document &&
    document.purchaseReview
      ? (document.purchaseRevision ?? 0)
      : undefined,
  );
  const purchaseChanged =
    kind === 'voucher' &&
    role === 'checker' &&
    document &&
    'purchaseRevision' in document &&
    (document.purchaseRevision ?? 0) !== (purchaseRevision ?? 0);
  const step = document?.approvals.find((item) => item.role === role);
  const titleRole = approvalTitleRoles.find((item) => item === role);
  const jobTitle =
    document && 'requesterId' in document && titleRole
      ? voucherJobTitles(document)[titleRole]
      : step
        ? approvalJobTitle(step)
        : '';
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const codeGate = useEmployeeCodeGate(setError);
  return (
    <Modal
      titleAction={<PVHelp guide={returning ? 'return' : 'approve'} />}
      title={
        returning
          ? 'Kembalikan pengajuan'
          : `Tanda tangani ${kind === 'voucher' ? 'pengajuan PV' : 'PV List'}`
      }
      onClose={onClose}
    >
      <form
        className="flex flex-col gap-5 p-6 mobile:p-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const submit = async () => {
            try {
              if (!person || version === undefined)
                throw new Error('Dokumen atau penugasan tidak tersedia.');
              if (!returning && (!confirmed || purchaseChanged))
                throw new Error(
                  'Periksa kembali dan konfirmasikan rincian terbaru sebelum menyetujui.',
                );
              await mutate(() =>
                decidePV(kind, id, {
                  commandId: commandId.current,
                  version,
                  role,
                  signature,
                  returned: returning,
                  reason,
                  reviewed: !returning && confirmed,
                  ...(kind === 'voucher' && role === 'checker' ? { purchaseRevision } : {}),
                }),
              );
              onClose();
            } catch (error) {
              setError(error instanceof Error ? error.message : 'Persetujuan belum tersimpan.');
            }
          };
          if (returning) await submit();
          else await codeGate.run(submit);
        }}
      >
        <p className="m-0 text-sm leading-relaxed text-muted-foreground">
          {returning
            ? `Pengajuan langsung dikembalikan ke ${kind === 'voucher' ? 'Admin pengaju' : 'Admin PV List'} terkait. Alasan akan terlihat pada tracking.`
            : `Anda menyetujui dokumen sebagai ${person?.name ?? 'PIC'} / ${roleNames[role]}. Nama, peran, waktu WIB, dan versi dokumen dicatat pada riwayat.`}
        </p>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {!returning &&
          role === 'checker' &&
          document &&
          'requesterId' in document &&
          document.approvalFlow === 'checked-last' &&
          document.purchaseReview && (
            <div className="grid gap-2 text-sm font-medium">
              {document.purchaseReview.findings?.map((note) => (
                <p className="m-0" key={note}>
                  {note}
                </p>
              ))}
              Setelah Anda menyetujui PV,{' '}
              {moduleTitles[document.purchaseReview.destination ?? 'purchase']} otomatis masuk
              antrean pengiriman ke Accurate.
            </div>
          )}
        {returning ? (
          <Field>
            <FieldLabel htmlFor="pv-return-reason">Alasan pengembalian</FieldLabel>
            <Textarea
              id="pv-return-reason"
              required
              minLength={10}
              maxLength={1000}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Jelaskan rincian yang harus diperbaiki Admin."
            />
          </Field>
        ) : (
          <>
            <SignatureInput
              value={signature}
              onChange={setSignature}
              name={person?.name ?? 'PIC'}
            />
            {jobTitle && (
              <div className="text-sm">
                <span className="mr-2 text-muted-foreground">Jabatan</span>
                <span>{jobTitle}</span>
              </div>
            )}
            <Field orientation="horizontal">
              <Checkbox
                id="pv-confirm-approval"
                checked={confirmed}
                onCheckedChange={(value) => setConfirmed(value === true)}
              />
              <FieldLabel htmlFor="pv-confirm-approval">
                Saya telah memeriksa rincian dan menyetujui dokumen ini.
              </FieldLabel>
            </Field>
          </>
        )}
        <div className="flex justify-end gap-2 mobile:grid mobile:grid-cols-1 mobile:[&>button]:min-h-11">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button
            type="submit"
            variant={returning ? 'destructive' : 'default'}
            disabled={
              saving || codeGate.checking || (!returning && (!confirmed || !!purchaseChanged))
            }
          >
            {returning ? 'Kembalikan ke Admin' : 'Tanda tangani & setujui'}
          </Button>
        </div>
      </form>
      {codeGate.profile && (
        <EmployeeCodeModal
          titleAction={<PVHelp guide="code" />}
          profile={codeGate.profile}
          onClose={codeGate.dismiss}
          onSaved={codeGate.resume}
        />
      )}
    </Modal>
  );
}
export { ListBuilder } from './pv-list-builder';
export function CompletePayment({ list, onClose }: { list: PVList; onClose: () => void }) {
  const { directory, mutate, saving } = usePaymentVoucher();
  const person = directory.find(
    (person) => person.role === 'services' && person.companyIds.includes(list.companyId),
  );
  const commandId = useRef(crypto.randomUUID());
  const [proof, setProof] = useState<File | null>(null);
  const uploadedProof = useRef<{ file: File; id: string } | null>(null);
  const [note, setNote] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  return (
    <Modal
      titleAction={<PVHelp guide="complete" />}
      title="Selesaikan pembayaran"
      onClose={onClose}
    >
      <form
        className="flex flex-col gap-5 p-6 mobile:p-4"
        onSubmit={async (event) => {
          event.preventDefault();
          try {
            if (!person || person.role !== 'services')
              throw new Error('Hanya PIC Services yang dapat menyelesaikan pembayaran.');
            await mutate(async () => {
              if (proof && uploadedProof.current?.file !== proof) {
                const uploaded = await uploadPaymentProof(proof, list.companyId);
                uploadedProof.current = { file: proof, id: uploaded.sourceId };
              }
              return completePV(list.id, {
                commandId: commandId.current,
                version: list.version,
                confirmed: true,
                proofId: proof ? uploadedProof.current?.id : undefined,
                notes: note,
              });
            });
            onClose();
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Pembayaran belum diperbarui.');
          }
        }}
      >
        <p className="m-0 text-sm leading-relaxed text-muted-foreground">
          Pastikan proses transfer di luar sistem telah selesai untuk seluruh PV dalam {list.number}
          .
        </p>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="payment-proof">
              Bukti pembayaran <span className="text-muted-foreground">(opsional)</span>
            </FieldLabel>
            <Input
              id="payment-proof"
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (
                  file &&
                  (!['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(
                    file.type,
                  ) ||
                    file.size > 10 * 1024 * 1024)
                ) {
                  setError('Gunakan PDF atau gambar maksimal 10 MB.');
                  return;
                }
                setProof(file ?? null);
                setError('');
              }}
            />
            <FieldDescription>Bukti akan disimpan bersama riwayat pembayaran.</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="payment-note">Catatan penyelesaian</FieldLabel>
            <Textarea
              id="payment-note"
              value={note}
              maxLength={1000}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Catatan transfer, jika diperlukan"
            />
          </Field>
          <Field orientation="horizontal">
            <Checkbox
              id="payment-done"
              checked={confirmed}
              onCheckedChange={(value) => setConfirmed(value === true)}
            />
            <FieldLabel htmlFor="payment-done">
              Transfer untuk PV List ini sudah selesai.
            </FieldLabel>
          </Field>
        </FieldGroup>
        <div className="flex justify-end gap-2 mobile:grid mobile:grid-cols-1 mobile:[&>button]:min-h-11">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={saving || !confirmed}>
            <Check data-icon="inline-start" />
            Tandai Selesai
          </Button>
        </div>
      </form>
    </Modal>
  );
}
