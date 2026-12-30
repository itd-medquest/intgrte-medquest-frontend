'use client';
import { useEffect, useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import type { InvoiceLine } from '../types';
import { sourceBlob } from '../services/payment-voucher-api';
import { Skeleton } from '@/components/ui/skeleton';
export function InvoicePreview({
  invoice,
  file,
}: {
  invoice: Pick<InvoiceLine, 'sourceId' | 'fileName'>;
  file?: File;
}) {
  const [url, setUrl] = useState('');
  const [mime, setMime] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let ignore = false;
    let source = '';
    setUrl('');
    setError('');
    async function load() {
      try {
        const blob = file ?? (invoice.sourceId ? await sourceBlob(invoice.sourceId) : undefined);
        if (!blob) throw new Error('Dokumen belum terunggah. Silakan upload ulang file sumber.');
        if (!ignore) {
          source = URL.createObjectURL(blob);
          setMime(blob.type);
          setUrl(source);
        }
      } catch (failure) {
        if (!ignore)
          setError(failure instanceof Error ? failure.message : 'Dokumen belum dapat ditampilkan.');
      }
    }
    void load();
    return () => {
      ignore = true;
      if (source) URL.revokeObjectURL(source);
    };
  }, [file, invoice.sourceId]);
  if (url)
    return mime === 'application/pdf' ? (
      <iframe
        data-pv-preview=""
        src={url}
        title={`Pratinjau ${invoice.fileName}`}
        className="h-[var(--invoice-preview-height,80dvh)] w-full rounded-xl border border-border"
      />
    ) : (
      <img
        data-pv-preview=""
        src={url}
        alt={`Pratinjau ${invoice.fileName}`}
        className="max-h-[var(--invoice-preview-height,80dvh)] w-full rounded-xl object-contain"
      />
    );
  if (!error)
    return (
      <Skeleton data-pv-preview="" className="h-[var(--invoice-preview-height,80dvh)] w-full" />
    );
  return (
    <Alert data-pv-preview="" variant="info">
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  );
}
