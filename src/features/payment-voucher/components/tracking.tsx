'use client';
import { PVHelp } from './pv-help';
import { useEffect, useState } from 'react';
import { signatureQR } from '../lib/signature-qr';
import { Check, Clock3, CornerUpLeft, FileCheck2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { ImportPagination } from '@/components/ui/pagination';
import { Modal } from '@/components/ui';
import { dateTime } from '@/lib/format';
import type { Approval, TrackingEvent } from '../types';
import { roleNames } from '../types';
import { approvalPICNames } from '../lib/workflow-view';
import { paidDateLabel } from '../lib/voucher-format';
import { activityNote } from '../lib/activity-format';

function ReturnReason({ reason }: { reason: string }) {
  return (
    <Alert variant="destructive" role="note" aria-label="Alasan pengembalian" className="mt-2">
      <CornerUpLeft />
      <AlertTitle>Alasan pengembalian</AlertTitle>
      <AlertDescription className="whitespace-pre-wrap break-words leading-relaxed">
        {activityNote(reason)}
      </AlertDescription>
    </Alert>
  );
}

export function ApprovalTracking({
  items,
  history,
  documentNumber,
  version,
}: {
  items: Approval[];
  history: TrackingEvent[];
  documentNumber: string;
  version: number;
}) {
  const [proof, setProof] = useState<Approval | null>(null);
  const [pagination, setPagination] = useState({ documentNumber, version, page: 1 });
  const pageSize = 5;
  const pages = Math.max(1, Math.ceil(history.length / pageSize));
  const page =
    pagination.documentNumber === documentNumber && pagination.version === version
      ? Math.min(pagination.page, pages)
      : 1;
  const activities = [...history].reverse().slice((page - 1) * pageSize, page * pageSize);
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle data-pv-tracking="">Tracking persetujuan</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5 pb-5">
          {items.map((item, index) => (
            <div key={`${item.role}:${index}`} className="flex gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                {item.status === 'approved' ? (
                  <Check className="size-4 text-success-foreground" />
                ) : item.status === 'returned' ? (
                  <CornerUpLeft className="size-4 text-destructive" />
                ) : (
                  <Clock3 className="size-4" />
                )}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-xs text-muted-foreground">{roleNames[item.role]}</span>
                  <Badge
                    variant={
                      item.status === 'approved'
                        ? 'success'
                        : item.status === 'returned'
                          ? 'destructive'
                          : 'outline'
                    }
                  >
                    {item.status === 'approved'
                      ? 'Disetujui'
                      : item.status === 'returned'
                        ? 'Dikembalikan'
                        : 'Menunggu'}
                  </Badge>
                </div>
                <strong className="text-sm">{approvalPICNames(item)}</strong>
                {item.at && (
                  <span className="text-xs text-muted-foreground">{dateTime(item.at)} WIB</span>
                )}
                {item.reason && <ReturnReason reason={item.reason} />}
                {item.status === 'approved' && (
                  <Button
                    variant="link"
                    size="sm"
                    className="h-auto self-start px-0"
                    onClick={() => setProof(item)}
                  >
                    <FileCheck2 data-icon="inline-start" />
                    Lihat tanda tangan
                  </Button>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card role="region" aria-label="Riwayat aktivitas">
        <CardHeader>
          <CardTitle>Riwayat aktivitas</CardTitle>
        </CardHeader>
        <CardContent className="pb-5">
          <ol className="m-0 flex list-none flex-col gap-5 p-0">
            {activities.map((item) => (
              <li key={item.id} className="border-l-2 border-border pl-4">
                <p className="m-0 text-sm font-medium">{item.action}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.actor} /{' '}
                  {item.actorRole === 'super_admin' ? 'Super Admin' : roleNames[item.role]}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {dateTime(item.at)} WIB / {item.documentNumber ? `${item.documentNumber} / ` : ''}
                  <span className="whitespace-nowrap">Versi {item.version}</span>
                </p>
                {item.note &&
                  (/^(Pengajuan|PV List) dikembalikan\b/i.test(item.action) ? (
                    <ReturnReason reason={item.note} />
                  ) : (
                    <p className="mt-2 text-xs leading-relaxed">{activityNote(item.note)}</p>
                  ))}
              </li>
            ))}
          </ol>
        </CardContent>
        {history.length > pageSize && (
          <ImportPagination
            page={page}
            total={history.length}
            pageSize={pageSize}
            label="Riwayat aktivitas"
            onPage={(page) => setPagination({ documentNumber, version, page })}
          />
        )}
      </Card>
      {proof && (
        <SignatureProof
          item={proof}
          number={documentNumber}
          version={version}
          onClose={() => setProof(null)}
        />
      )}
    </>
  );
}
function SignatureProof({
  item,
  number,
  version,
  onClose,
}: {
  item: Approval;
  number: string;
  version: number;
  onClose: () => void;
}) {
  const [qr, setQr] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    if (item.signature?.method !== 'qr') return;
    if (!item.verificationUrl) {
      setError('Bukti persetujuan belum tersedia.');
      return;
    }
    signatureQR(item.verificationUrl)
      .then((value) => {
        if (active) setQr(value);
      })
      .catch(() => {
        if (active) setError('QR belum dapat dibuat. Tutup dan coba kembali.');
      });
    return () => {
      active = false;
    };
  }, [item, number, version]);
  return (
    <Modal titleAction={<PVHelp guide="proof" />} title="Bukti persetujuan" onClose={onClose}>
      <div className="flex flex-col items-center gap-4 p-6 text-center">
        <Badge variant="info">Persetujuan tercatat</Badge>
        {item.signature?.image && (
          <img
            src={item.signature.image}
            alt={`Tanda tangan ${item.name}`}
            className="h-24 w-full bg-white object-contain"
          />
        )}
        {qr && <img src={qr} width={240} height={240} alt="QR verifikasi persetujuan" />}
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        {item.signature?.method !== 'upload' && (
          <p className="m-0 text-sm">
            {item.employeeCode ?? '—'} - {item.at ? paidDateLabel(item.at).toUpperCase() : '—'}
          </p>
        )}
        {item.signature?.method === 'qr' && item.verificationUrl && (
          <Button variant="outline" asChild>
            <a href={item.verificationUrl} target="_blank" rel="noopener noreferrer">
              Buka verifikasi
            </a>
          </Button>
        )}
      </div>
    </Modal>
  );
}
