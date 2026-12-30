'use client';
import { PVHelp } from './pv-help';
import { useState } from 'react';
import { Modal } from '@/components/ui';
import { InvoicePreview } from './invoice-preview';
import { Download, Eye, FileText, FileImage, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { downloadProof } from '../services/payment-voucher-api';
import type { Voucher } from '../types';

export function VoucherAttachments({
  files,
  onRemove,
}: {
  files: NonNullable<Voucher['attachments']>;
  onRemove?: (id: string) => void;
}) {
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<(typeof files)[number] | null>(null);
  if (!files.length) return null;
  return (
    <section aria-label="Lampiran tambahan" className="flex min-w-0 flex-col gap-2">
      {!onRemove && <h3 className="text-sm font-medium">Lampiran tambahan ({files.length})</h3>}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-3">
        {files.map((file) => (
          <div
            key={file.sourceId}
            className="flex min-w-0 items-center gap-1 rounded-xl border border-border bg-card p-2 text-sm transition-colors hover:border-primary/40"
          >
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-2 rounded-lg text-left hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
              title={file.name}
              aria-label={`Lihat ${file.name}`}
              onClick={() => setPreview(file)}
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                {/\.pdf$/i.test(file.name) ? <FileText size={18} /> : <FileImage size={18} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{file.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {file.name.split('.').pop()?.toUpperCase()} ·{' '}
                  {file.size >= 1048576
                    ? (file.size / 1048576).toFixed(1) + ' MB'
                    : Math.ceil(file.size / 1024) + ' KB'}
                </span>
              </span>
              <Eye className="size-4 shrink-0" />
            </button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Unduh ${file.name}`}
              onClick={async () => {
                setError('');
                try {
                  await downloadProof(file.sourceId, file.name);
                } catch {
                  setError('Lampiran gagal diunduh. Coba lagi.');
                }
              }}
            >
              <Download />
            </Button>
            {onRemove && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Lepas ${file.name}`}
                onClick={() => onRemove(file.sourceId)}
              >
                <Trash2 className="text-destructive" />
              </Button>
            )}
          </div>
        ))}
      </div>
      {preview && (
        <Modal
          titleAction={<PVHelp guide="attachment" />}
          title={preview.name}
          onClose={() => setPreview(null)}
          className="w-[min(980px,calc(100vw-2rem))] [&_h2]:break-all"
        >
          <div className="p-3 [--invoice-preview-height:70dvh]">
            <InvoicePreview invoice={{ sourceId: preview.sourceId, fileName: preview.name }} />
          </div>
        </Modal>
      )}
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
