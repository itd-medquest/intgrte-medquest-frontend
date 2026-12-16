'use client';
import { useRef, useState } from 'react';
import { LoaderCircle, UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { cn } from '@/lib/cn';

/** Reuses the invoice upload's shared Button variant and drag/drop interaction. */
export function InvoiceUpload({
  busy,
  progress,
  onFiles,
}: {
  busy: boolean;
  progress: string;
  onFiles: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const [drag, setDrag] = useState(false);
  return (
    <Field data-disabled={busy}>
      <FieldLabel htmlFor="pv-source">Pilih invoice vendor</FieldLabel>
      <Input
        id="pv-source"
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
        variant="upload"
        disabled={busy}
        className={cn(
          'h-auto min-h-60 w-full gap-3 whitespace-normal px-6 py-8 text-center mobile:min-h-48',
          drag && 'border-primary bg-accent/40',
        )}
        aria-describedby="pv-upload-limits"
        aria-label="Upload invoice vendor"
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
          className="flex size-12 items-center justify-center rounded-xl border border-primary/15 bg-accent text-primary"
          aria-hidden="true"
        >
          {busy ? <LoaderCircle className="motion-safe:animate-spin" /> : <UploadCloud />}
        </span>
        <strong className="text-base font-semibold text-foreground mobile:text-sm">
          {busy ? 'Membaca invoice…' : 'Tarik file ke sini, atau klik untuk memilih'}
        </strong>
        <span className="text-xs text-muted-foreground">
          PDF, JPG, PNG, atau WebP · Bisa upload beberapa invoice
        </span>
      </Button>
      <FieldDescription id="pv-upload-limits">
        Maksimal 10 file · 10 MB per file · Total 25 MB
      </FieldDescription>
      <p role="status" aria-live="polite" className="m-0 text-sm text-muted-foreground">
        {progress}
      </p>
    </Field>
  );
}
