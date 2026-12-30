'use client';
import { PVHelp } from './pv-help';
import { useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Modal } from '@/components/ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { SelectField, SelectFieldOption } from '@/components/ui/select-field';
import { Textarea } from '@/components/ui/textarea';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { EmployeeCodeModal } from '@/features/auth/components/employee-code-modal';
import { useEmployeeCodeGate } from '@/features/auth/hooks/use-employee-code-gate';
import { usePaymentVoucher } from '../hooks/use-payment-voucher';
import { currencyOf, pvMoney, totalsLabel } from '../lib/currency';
import { eligibleVouchers } from '../lib/workflow-view';
import { emptyFinance } from '../lib/voucher-format';
import { savePVList } from '../services/payment-voucher-api';
import type { FinanceFields, PVList, Signature } from '../types';
import { VoucherFinanceFields } from './voucher-finance-fields';
import { PVListPicker } from './pv-list-picker';
import type { FundingBank } from '../lib/list-document';
import { PVListDocument } from './pv-list-document';
import { SignatureInput } from './signature-input';
import styles from './voucher-editor.module.css';

export function ListBuilder({
  previous,
  onClose,
  onSaved,
}: {
  previous?: PVList;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const { state, directory, mutate, saving, companies } = usePaymentVoucher();
  const person = directory.find((person) => person.role === 'finance') ?? null;
  const commandId = useRef(crypto.randomUUID());
  const [companyId, setCompanyId] = useState(previous?.companyId ?? person?.companyIds[0] ?? '');
  const [selected, setSelected] = useState<string[]>(previous?.voucherIds ?? []);
  const [fundingBanks, setFundingBanks] = useState<NonNullable<PVList['fundingBanks']>>(
    previous?.fundingBanks ?? {},
  );
  const [pickerBank, setPickerBank] = useState<FundingBank | null>(null);
  const [financeId, setFinanceId] = useState('');
  const [notes, setNotes] = useState(previous?.notes ?? '');
  const [error, setError] = useState('');
  const [signature, setSignature] = useState<Signature>({ method: 'qr' });
  const [financeFields, setFinanceFields] = useState<Record<string, FinanceFields>>({});
  const codeGate = useEmployeeCodeGate(setError);
  const eligible = eligibleVouchers(state, companyId, previous?.id);
  const rows = eligible.filter((item) => selected.includes(item.id));
  const activeFinance = rows.find((row) => row.id === financeId) ?? rows[0];
  const preview: PVList = {
    id: previous?.id ?? 'pv-list-preview',
    number: previous?.number ?? 'PV List baru',
    companyId,
    voucherIds: selected,
    fundingBanks,
    checkedById: person?.id ?? '',
    checkedBy: person?.name ?? '',
    status: 'draft',
    version: (previous?.version ?? 0) + 1,
    createdAt: previous?.createdAt ?? new Date().toISOString(),
    notes,
    history: [],
    approvals: [
      {
        role: 'finance',
        personId: person?.id ?? '',
        name: person?.name ?? 'Admin PV List',
        status: 'pending',
      },
      ...(['services', 'director'] as const).map((role) => ({
        role,
        personId: '',
        name:
          role === 'services' ? 'PIC Services sesuai penugasan PT' : 'Direktur sesuai penugasan PT',
        status: 'pending' as const,
      })),
    ],
  };
  return (
    <Modal
      titleAction={<PVHelp guide="builder" />}
      title={previous ? 'Revisi PV List' : 'Buat PV List'}
      onClose={onClose}
      className={styles.review}
    >
      <form
        className={styles.form}
        onSubmit={async (event) => {
          event.preventDefault();
          if (!person) {
            setError('Akun Anda belum ditugaskan sebagai Admin PV List.');
            return;
          }
          if (!selected.length || selected.some((id) => !fundingBanks[id])) {
            setError('Pilih PV dan tentukan bank sumber BCA atau BNI untuk setiap PV.');
            return;
          }
          if (rows.some((voucher) => voucher.purchaseSync?.status !== 'synced')) {
            setError(
              'Tunggu semua PV berhasil disinkronkan ke Accurate sebelum mengajukan PV List.',
            );
            return;
          }
          await codeGate.run(async () => {
            try {
              const result = await mutate(() =>
                savePVList({
                  commandId: commandId.current,
                  companyId,
                  voucherIds: selected,
                  fundingBanks: Object.fromEntries(selected.map((id) => [id, fundingBanks[id]])),
                  signature,
                  notes,
                  previousId: previous?.id,
                  expectedVersion: previous?.version,
                  financeFields,
                }),
              );
              onSaved(result.id);
            } catch (failure) {
              setError(failure instanceof Error ? failure.message : 'PV List belum tersimpan.');
            }
          });
        }}
      >
        <div className={cn(styles.body, 'intgrte-scrollbar')}>
          <Alert variant="info">
            <AlertDescription>
              Pilih PV dengan approval lengkap dari satu PT. BCA dan BNI adalah bank sumber
              pembayaran; bank tujuan tetap mengikuti Paid To. Nominal tiap mata uang dijumlahkan
              terpisah tanpa konversi.
            </AlertDescription>
          </Alert>
          {error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <FieldGroup className="grid gap-5 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="pvl-company">Perusahaan PV List</FieldLabel>
              <SelectField
                id="pvl-company"
                value={companyId}
                disabled={!!previous}
                onValueChange={(value) => {
                  setCompanyId(value);
                  setSelected([]);
                  setFundingBanks({});
                }}
              >
                {companies
                  .filter((company) => person?.companyIds.includes(company.id))
                  .map((company) => (
                    <SelectFieldOption key={company.id} value={company.id}>
                      {company.name}
                    </SelectFieldOption>
                  ))}
              </SelectField>
            </Field>
            <Field>
              <FieldLabel>Admin PV List</FieldLabel>
              <p className="m-0 text-sm">{person?.name ?? 'PIC belum ditentukan'}</p>
              <FieldDescription>
                Approval Direktur dan Services berjalan paralel setelah daftar diajukan.
              </FieldDescription>
            </Field>
          </FieldGroup>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Badge variant="outline">{selected.length} PV dipilih</Badge>
            <strong className="text-lg tabular-nums">{totalsLabel(rows)}</strong>
          </div>
          <PVListDocument
            list={preview}
            vouchers={rows}
            onAdd={setPickerBank}
            onRemove={(voucher) => {
              setSelected((current) => current.filter((id) => id !== voucher.id));
              setFundingBanks((current) =>
                Object.fromEntries(Object.entries(current).filter(([id]) => id !== voucher.id)),
              );
              setError('');
            }}
          >
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="pvl-notes">Catatan Finance</FieldLabel>
                <Textarea
                  id="pvl-notes"
                  value={notes}
                  maxLength={1000}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Catatan pembayaran, jika diperlukan"
                />
              </Field>
              {activeFinance && (
                <Collapsible className="rounded-2xl border border-border p-2">
                  <CollapsibleTrigger asChild>
                    <Button
                      variant="ghost"
                      className="w-full justify-between whitespace-normal text-left"
                    >
                      Data Finance PV (opsional)
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="flex flex-col gap-4 p-3">
                    <Field>
                      <FieldLabel htmlFor="pvl-finance-voucher">
                        Pilih PV untuk data Finance
                      </FieldLabel>
                      <SelectField
                        id="pvl-finance-voucher"
                        value={activeFinance.id}
                        onValueChange={setFinanceId}
                      >
                        {rows.map((voucher) => (
                          <SelectFieldOption key={voucher.id} value={voucher.id}>
                            {voucher.number} / {voucher.vendor}
                          </SelectFieldOption>
                        ))}
                      </SelectField>
                    </Field>
                    <VoucherFinanceFields
                      prefix={activeFinance.id}
                      currency={currencyOf(activeFinance)}
                      value={
                        financeFields[activeFinance.id] ?? activeFinance.finance ?? emptyFinance()
                      }
                      onChange={(value) =>
                        setFinanceFields((current) => ({ ...current, [activeFinance.id]: value }))
                      }
                    />
                  </CollapsibleContent>
                </Collapsible>
              )}
              <SignatureInput value={signature} onChange={setSignature} name="Admin PV List" />
            </FieldGroup>
          </PVListDocument>
        </div>
        <div className={styles.footer}>
          <span className="text-xs text-muted-foreground">
            {selected.length} PV · {companies.find((company) => company.id === companyId)?.name}
          </span>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={
                saving ||
                codeGate.checking ||
                !selected.length ||
                person?.role !== 'finance' ||
                rows.some((voucher) => voucher.purchaseSync?.status !== 'synced')
              }
            >
              <Send data-icon="inline-start" />
              Tanda tangani &amp; ajukan PV List
            </Button>
          </div>
        </div>
      </form>
      {pickerBank && (
        <PVListPicker
          key={pickerBank}
          bank={pickerBank}
          capacity={100 - selected.length}
          vouchers={eligible.filter((voucher) => !selected.includes(voucher.id))}
          onClose={() => setPickerBank(null)}
          onSave={(ids) => {
            setSelected((current) => [...new Set([...current, ...ids])]);
            setFundingBanks((current) => ({
              ...current,
              ...Object.fromEntries(ids.map((id) => [id, pickerBank])),
            }));
            setPickerBank(null);
            setError('');
          }}
        />
      )}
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
