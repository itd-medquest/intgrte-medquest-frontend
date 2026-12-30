'use client';
import { useState } from 'react';
import { Modal } from '@/components/ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { getProfile, saveProfile, type UserProfile } from '../services/profile.service';

export function EmployeeCodeModal({
  profile,
  titleAction,
  onClose,
  onSaved,
}: {
  profile: UserProfile;
  titleAction?: React.ReactNode;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [code, setCode] = useState(profile.employeeCode ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(profile.version);
  return (
    <Modal
      titleAction={titleAction}
      title="Lengkapi kode karyawan"
      onClose={() => {
        if (!busy) onClose();
      }}
      onEscapeKeyDown={(event) => {
        if (busy) event.preventDefault();
      }}
      onPointerDownOutside={(event) => {
        if (busy) event.preventDefault();
      }}
    >
      <form
        className="p-6 mobile:p-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          setBusy(true);
          setError('');
          try {
            await saveProfile({
              employeeCode: code.trim().toUpperCase(),
              expectedVersion: version,
            });
            onSaved();
          } catch (failure) {
            setError(failure instanceof Error ? failure.message : 'Kode karyawan belum tersimpan.');
            await getProfile()
              .then((value) => setVersion(value.version))
              .catch(() => {});
          } finally {
            setBusy(false);
          }
        }}
      >
        <FieldGroup>
          <p className="m-0 text-sm leading-relaxed text-muted-foreground">
            Masukkan kode karyawan Anda untuk penanda dan tanda tangan PV. Kode akan disimpan ke
            profil dan digunakan otomatis pada PV berikutnya.
          </p>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Field>
            <FieldLabel htmlFor="required-employee-code">Kode karyawan</FieldLabel>
            <Input
              id="required-employee-code"
              autoFocus
              required
              maxLength={40}
              value={code}
              disabled={busy}
              autoCapitalize="characters"
              autoComplete="off"
              onChange={(event) => setCode(event.target.value.toUpperCase())}
            />
            <FieldDescription>
              Profil: {profile.name}. Huruf otomatis menjadi kapital.
            </FieldDescription>
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={busy || !code.trim()}>
              {busy ? 'Menyimpan…' : 'Simpan kode & lanjutkan'}
            </Button>
          </div>
        </FieldGroup>
      </form>
    </Modal>
  );
}
