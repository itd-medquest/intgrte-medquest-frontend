'use client';
import { PVHelp } from './pv-help';
import { useId, useState } from 'react';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

export function ApprovalJobTitle({
  value,
  label,
  onSave,
}: {
  value: string;
  label: string;
  onSave?: (value: string) => Promise<unknown> | void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  if (!value) return null;
  return (
    <span className="inline-flex max-w-full items-center justify-center gap-1">
      <span className="min-w-0 wrap-break-word">{value}</span>
      {onSave && (
        <Dialog
          open={open}
          onOpenChange={(next) => {
            if (saving) return;
            setOpen(next);
            if (next) {
              setDraft(value);
              setError('');
            }
          }}
        >
          <DialogTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={'Ubah jabatan ' + label}
              className="shrink-0 print:hidden"
            >
              <Pencil />
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <div className="flex items-center gap-1 pr-6">
                <DialogTitle>Ubah jabatan penandatangan</DialogTitle>
                <PVHelp guide="job" />
              </div>
              <DialogDescription>{label}</DialogDescription>
            </DialogHeader>
            <form
              className="flex flex-col gap-4"
              onSubmit={async (event) => {
                event.preventDefault();
                event.stopPropagation();
                if (saving || !draft.trim()) return;
                setSaving(true);
                setError('');
                try {
                  await onSave(draft.trim());
                  setOpen(false);
                } catch (failure) {
                  setError(failure instanceof Error ? failure.message : 'Jabatan belum tersimpan.');
                } finally {
                  setSaving(false);
                }
              }}
            >
              <Field data-invalid={!!error}>
                <FieldLabel htmlFor={id}>Jabatan</FieldLabel>
                <Input
                  id={id}
                  value={draft}
                  maxLength={80}
                  required
                  disabled={saving}
                  aria-invalid={!!error}
                  onChange={(event) => setDraft(event.target.value)}
                />
                {error && <FieldError>{error}</FieldError>}
              </Field>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => setOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={saving || !draft.trim()}>
                  {saving ? 'Menyimpan...' : 'Simpan jabatan'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </span>
  );
}
