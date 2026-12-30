'use client';
import { useRef, useState } from 'react';
import { LoaderCircle, UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldLabel } from '@/components/ui/field';
import { cn } from '@/lib/cn';

/** Reuses the invoice upload's shared Button variant and drag/drop interaction. */
export function InvoiceUpload({
  busy,
  progress,
  onFiles,
  attachment = false,
  buttonRef,
}: {
  attachment?: boolean;
  buttonRef?: React.Ref<HTMLButtonElement>;
  busy: boolean;
  progress: string;
  onFiles: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const [drag, setDrag] = useState(false);
  const id = attachment ? 'pv-attachments' : 'pv-source';
  return (
    <Field data-disabled={busy} className="min-w-0">
      <FieldLabel htmlFor={id} className={attachment ? undefined : 'sr-only'}>
        {attachment ? 'Lampiran tambahan (opsional)' : 'Pilih invoice vendor'}
      </FieldLabel>
      <Input
        id={id}
        ref={input}
        type="file"
        multiple
        accept="application/pdf,image/png,image/jpeg,image/webp"
        className="absolute size-px overflow-hidden opacity-0 pointer-events-none"
        style={{ width: 1, height: 1, padding: 0 }}
        disabled={busy}
        tabIndex={-1}
        onChange={(event) => {
          onFiles(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />
      <Button
        type="button"
        ref={buttonRef}
        variant="upload"
        disabled={busy}
        className={cn(
          'w-full gap-3 whitespace-normal rounded-2xl px-4 py-5 text-center',
          attachment ? 'h-auto min-h-24 flex-row rounded-xl' : 'min-h-40 flex-1 sm:min-h-56',
          drag && 'border-primary bg-accent/40',
        )}
        aria-describedby={id + '-limits'}
        aria-label={attachment ? 'Unggah lampiran tambahan' : 'Upload invoice vendor dengan OCR'}
        onClick={() => input.current?.click()}
        onDragEnter={(event) => {
          event.preventDefault();
          depth.current++;
          setDrag(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = busy ? 'none' : 'copy';
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          if (--depth.current <= 0) setDrag(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          depth.current = 0;
          setDrag(false);
          if (!busy) onFiles(Array.from(event.dataTransfer.files));
        }}
      >
        <span
          className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-accent text-accent-foreground"
          aria-hidden="true"
        >
          {busy ? <LoaderCircle className="motion-safe:animate-spin" /> : <UploadCloud />}
        </span>
        <span className="flex min-w-0 flex-col gap-1">
          <strong className="text-base font-semibold text-foreground mobile:text-sm">
            {attachment ? 'Tarik file ke sini atau klik untuk memilih' : 'Baca invoice dengan OCR'}
          </strong>
          {!attachment && (
            <span className="text-xs font-normal text-muted-foreground">
              Tarik atau pilih file untuk mengisi rincian otomatis
            </span>
          )}
          <span
            id={id + '-limits'}
            className="mt-1 text-xs font-normal leading-relaxed text-muted-foreground"
          >
            PDF, JPG, PNG atau WebP · Maksimal 10 file · 10 MB per file · Total 25 MB
          </span>
        </span>
      </Button>
      {progress && (
        <p role="status" className="m-0 text-sm text-muted-foreground">
          {progress}
        </p>
      )}
    </Field>
  );
}
