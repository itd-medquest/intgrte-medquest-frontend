'use client';
import { PVHelp } from './pv-help';
import { useEffect, useState } from 'react';
import { verification, type ApprovalProof } from '../services/payment-voucher-api';
import { ShieldCheck, RefreshCw, WifiOff } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BrandLogo } from '@/components/common/brand-logo';
import { Skeleton } from '@/components/ui/skeleton';
import { dateTime } from '@/lib/format';
import { roleNames } from '../types';
import styles from './approval-verification.module.css';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function ApprovalVerification({
  token,
  voucherId,
  invalidContext = false,
}: {
  token: string;
  voucherId?: string;
  invalidContext?: boolean;
}) {
  const [proof, setProof] = useState<ApprovalProof | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setProof(null);
    setUnavailable(false);
    if (
      !uuid.test(token) ||
      invalidContext ||
      (voucherId !== undefined && !/^[\w-]{1,100}$/.test(voucherId))
    ) {
      setProof({ valid: false, reason: 'not_found' });
      return;
    }
    verification(token, voucherId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setProof(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setUnavailable(true);
      });
    return () => controller.abort();
  }, [token, voucherId, invalidContext, attempt]);
  const valid = proof?.valid === true;
  return (
    <main
      data-pv-page=""
      className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-10 sm:px-6"
    >
      <div className="w-full max-w-2xl">
        <header className="mb-8 flex flex-col items-center gap-3 text-center">
          <BrandLogo className="w-32" />
        </header>
        <Card
          className="overflow-hidden"
          data-verification-state={
            unavailable ? 'unavailable' : proof ? (valid ? 'valid' : 'invalid') : 'loading'
          }
        >
          {!proof && !unavailable ? (
            <CardContent className="space-y-5 p-8" role="status" aria-label="Memeriksa persetujuan">
              <Skeleton className="mx-auto size-20 rounded-full" />
              <Skeleton className="mx-auto h-6 w-48" />
              <Skeleton className="h-32 w-full" />
            </CardContent>
          ) : (
            <>
              <CardHeader className="flex-col items-center gap-4 px-6 pb-6 pt-8 text-center sm:px-8">
                <div
                  className={`flex size-20 shrink-0 items-center justify-center rounded-full ${unavailable ? 'bg-muted text-muted-foreground' : valid ? `text-success-foreground ${styles.success}` : `text-destructive ${styles.failure}`}`}
                >
                  {unavailable ? (
                    <WifiOff className="size-10" strokeWidth={2.5} aria-hidden="true" />
                  ) : (
                    <svg
                      className="size-10"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      {valid ? (
                        <path d="m4 12 5 5L20 6" pathLength={1} />
                      ) : (
                        <>
                          <path d="m6 6 12 12" pathLength={1} />
                          <path d="M18 6 6 18" pathLength={1} />
                        </>
                      )}
                    </svg>
                  )}
                </div>
                <Badge variant={unavailable ? 'secondary' : valid ? 'success' : 'destructive'}>
                  {unavailable ? 'Belum dapat diperiksa' : valid ? 'Terverifikasi' : 'Tidak valid'}
                </Badge>
                <div className="space-y-2">
                  <div className="flex items-center justify-center gap-1">
                    <CardTitle className="text-2xl">
                      {unavailable
                        ? 'Verifikasi belum tersedia'
                        : valid
                          ? 'Persetujuan valid'
                          : 'QR tidak valid'}
                    </CardTitle>
                    <PVHelp guide="verify" />
                  </div>
                  <CardDescription className="max-w-md leading-relaxed">
                    {unavailable
                      ? 'Koneksi ke layanan verifikasi belum berhasil. Silakan coba kembali.'
                      : valid
                        ? 'Tanda tangan ini tercatat pada dokumen Payment Voucher di intgrte.'
                        : proof && !proof.valid && proof.reason === 'no_longer_valid'
                          ? 'Persetujuan ini sudah tidak berlaku. Dokumen telah dikembalikan atau direvisi. Minta dokumen terbaru kepada penerbit.'
                          : 'Tautan tidak dikenali atau tidak sesuai dengan dokumen ini. Hubungi penerbit untuk mendapatkan dokumen yang benar.'}
                  </CardDescription>
                </div>
              </CardHeader>
              {proof?.valid && (
                <CardContent className="flex flex-col gap-6 px-6 pb-8 sm:px-8">
                  <dl className="m-0 grid grid-cols-1 gap-x-6 gap-y-5 border-t border-border pt-6 sm:grid-cols-2">
                    {[
                      ['Nama PIC', proof.name],
                      ['Kode karyawan', proof.employeeCode ?? 'Belum tercatat'],
                      ['Peran persetujuan', roleNames[proof.role]],
                      ['Tanggal tanda tangan', `${dateTime(proof.approvedAt)} WIB`],
                    ].map(([label, value]) => (
                      <div key={label} className="min-w-0 space-y-1">
                        <dt className="text-xs text-muted-foreground">{label}</dt>
                        <dd className="m-0 break-words text-sm font-medium">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <section
                    aria-label="Dokumen yang ditandatangani"
                    className="space-y-3 rounded-2xl border border-border bg-muted/40 p-5"
                  >
                    {proof.documentKind === 'list' && (
                      <p className="m-0 break-words text-sm font-medium">
                        PV List: {proof.documentNumber}
                      </p>
                    )}
                    {proof.vouchers.map((voucher) => (
                      <div
                        key={voucher.documentNumber}
                        className="space-y-2 border-b border-border pb-4 last:border-0 last:pb-0"
                      >
                        <p className="m-0 text-xs text-muted-foreground">Reference Number PV</p>
                        <p className="m-0 font-mono text-3xl font-semibold tracking-widest tabular-nums">
                          {voucher.referenceNumber ?? '—'}
                        </p>
                        <p className="m-0 break-words text-sm">{voucher.documentNumber}</p>
                        <p className="m-0 text-xs leading-relaxed text-muted-foreground">
                          Tanggal pengajuan PV:{' '}
                          {voucher.submittedAt
                            ? `${dateTime(voucher.submittedAt)} WIB`
                            : 'Belum tercatat'}
                        </p>
                      </div>
                    ))}
                  </section>
                </CardContent>
              )}
              {unavailable && (
                <CardContent className="flex justify-center pb-8">
                  <Button variant="outline" onClick={() => setAttempt((value) => value + 1)}>
                    <RefreshCw data-icon="inline-start" />
                    Coba lagi
                  </Button>
                </CardContent>
              )}
            </>
          )}
        </Card>
        <footer className="mt-6 flex items-center justify-center gap-2 text-center text-xs leading-relaxed text-muted-foreground">
          <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
          Secure Platform · Verified by Intgrte
        </footer>
      </div>
    </main>
  );
}
