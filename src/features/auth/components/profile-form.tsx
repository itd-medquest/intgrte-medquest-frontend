'use client';
import { useEffect, useRef, useState } from 'react';
import { Save, UserRound } from 'lucide-react';
import { useWorkspace } from '@/components/common/workspace-context';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { getProfile, saveProfile, type UserProfile } from '../services/profile.service';
import { prepareProfilePhoto } from '../utils/profile-photo';

export function ProfileForm() {
  const { actor } = useWorkspace();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [code, setCode] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [attempt, setAttempt] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    setError('');
    void getProfile(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return;
        setProfile(value);
        setCode(value.employeeCode ?? '');
        setImage(value.image);
      })
      .catch((failure) => {
        if (!controller.signal.aborted)
          setError(failure instanceof Error ? failure.message : 'Profil belum dapat dimuat.');
      });
    return () => controller.abort();
  }, [actor.id, attempt]);
  const changed =
    !!profile && (code.trim() !== (profile.employeeCode ?? '') || image !== profile.image);
  return (
    <Card className="w-full max-w-2xl">
      <CardHeader className="items-start">
        <div>
          <CardTitle>Profil saya</CardTitle>
          <CardDescription>
            Lengkapi identitas yang digunakan pada dokumen Payment Voucher.
          </CardDescription>
        </div>
        <UserRound className="size-5 text-muted-foreground" aria-hidden="true" />
      </CardHeader>
      <CardContent className="pb-5">
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (!profile || busy) return;
            setError('');
            setSuccess('');
            if (profile.employeeCode && !code.trim()) {
              setError('Kode karyawan yang sudah tersimpan tidak boleh kosong.');
              return;
            }
            setBusy(true);
            try {
              const value = await saveProfile({
                expectedVersion: profile.version,
                ...(code.trim() ? { employeeCode: code.trim().toUpperCase() } : {}),
                ...(image !== profile.image ? { image } : {}),
              });
              setProfile(value);
              setCode(value.employeeCode ?? '');
              setImage(value.image);
              setSuccess('Profil berhasil disimpan.');
            } catch (failure) {
              setError(failure instanceof Error ? failure.message : 'Profil belum tersimpan.');
            } finally {
              setBusy(false);
            }
          }}
        >
          <FieldGroup>
            {error && (
              <Alert variant="destructive">
                <AlertDescription>
                  {error}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => setAttempt((value) => value + 1)}
                  >
                    {profile ? 'Muat ulang profil' : 'Coba lagi'}
                  </Button>
                </AlertDescription>
              </Alert>
            )}
            {success && (
              <Alert variant="success" role="status">
                <AlertDescription>{success}</AlertDescription>
              </Alert>
            )}
            {!profile ? (
              <>
                <Skeleton className="h-20" />
                <Skeleton className="h-28" />
              </>
            ) : (
              <>
                <Field>
                  <FieldLabel htmlFor="profile-photo">Foto profil</FieldLabel>
                  <div className="flex flex-wrap items-center gap-4">
                    <Avatar className="size-20">
                      <AvatarImage src={image ?? undefined} alt={`Foto profil ${profile.name}`} />
                      <AvatarFallback>{profile.name.slice(0, 1).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <Input
                        ref={fileInput}
                        id="profile-photo"
                        type="file"
                        className="sr-only"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={busy}
                        onChange={async (event) => {
                          const file = event.target.files?.[0];
                          event.target.value = '';
                          if (!file) return;
                          setBusy(true);
                          setError('');
                          setSuccess('');
                          try {
                            setImage(await prepareProfilePhoto(file));
                          } catch (failure) {
                            setError(
                              failure instanceof Error
                                ? failure.message
                                : 'Foto belum dapat diproses.',
                            );
                          } finally {
                            setBusy(false);
                          }
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        className="self-start"
                        disabled={busy}
                        onClick={() => fileInput.current?.click()}
                      >
                        {image ? 'Ganti foto' : 'Unggah foto'}
                      </Button>
                      {image && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          className="self-start"
                          onClick={() => {
                            setImage(null);
                            setSuccess('');
                          }}
                        >
                          Hapus foto
                        </Button>
                      )}
                    </div>
                  </div>
                  <FieldDescription>
                    PNG, JPG, atau WebP, maksimal 5 MB. Tanpa foto, avatar menggunakan huruf depan
                    nama.
                  </FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="profile-name">Nama</FieldLabel>
                  <Input id="profile-name" value={profile.name} readOnly autoComplete="name" />
                  <FieldDescription>
                    Nama mengikuti data akun dan tidak dapat diubah di sini.
                  </FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="profile-employee-code">Kode karyawan</FieldLabel>
                  <Input
                    id="profile-employee-code"
                    value={code}
                    maxLength={40}
                    autoCapitalize="characters"
                    autoComplete="off"
                    disabled={busy}
                    onChange={(event) => {
                      setCode(event.target.value.toUpperCase());
                      setSuccess('');
                    }}
                  />
                  <FieldDescription>
                    Kode disimpan dalam huruf kapital dan dicantumkan pada penanda End of Data.
                  </FieldDescription>
                </Field>
                <Button type="submit" className="self-start" disabled={busy || !changed}>
                  <Save data-icon="inline-start" />
                  {busy ? 'Menyimpan…' : 'Simpan profil'}
                </Button>
              </>
            )}
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
