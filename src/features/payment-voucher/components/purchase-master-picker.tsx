'use client';
import { PVHelp } from './pv-help';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Check, ChevronRight, Search, X } from 'lucide-react';
import { Modal } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupInput, InputGroupAddon } from '@/components/ui/input-group';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { cn } from '@/lib/cn';
import { searchPurchaseMasters, purchaseMasterDetail } from '../services/payment-voucher-api';
import type { PurchaseMaster, PurchaseMasterKind } from '../purchase-types';
// Matches sp.pageSize and the page limit of the purchase-masters endpoint.
const pageSize = 20;
const maxPage = 1000;
const names = {
  vendor: 'Pemasok',
  item: 'Barang & Jasa',
  glaccount: 'Akun perkiraan',
  'payment-term': 'Syarat pembayaran',
};
type MasterButtonProps = Omit<ComponentProps<typeof Button>, 'name'> & {
  name?: string;
  code?: string;
  placeholder: string;
};

export function PurchaseMasterButton({
  name,
  code,
  placeholder,
  className,
  disabled,
  ...props
}: MasterButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      aria-haspopup="dialog"
      aria-description={name && [name, code].filter(Boolean).join(' · ')}
      disabled={disabled}
      className={cn(
        'h-auto min-h-10.5 w-full min-w-0 justify-between gap-3 px-3 py-2 text-left whitespace-normal aria-invalid:border-destructive',
        className,
      )}
      {...props}
    >
      <span className="flex min-w-0 flex-col gap-0.5 wrap-anywhere">
        <span className={name ? 'text-foreground' : 'font-normal text-muted-foreground'}>
          {name || placeholder}
        </span>
        {code && <span className="text-xs font-normal text-muted-foreground">{code}</span>}
      </span>
      {!disabled && (
        <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-secondary-foreground">
          <Search aria-hidden />
          {name ? 'Ubah' : 'Pilih'}
        </span>
      )}
    </Button>
  );
}

export function PurchaseMasterPicker({
  companyId,
  kind,
  payable,
  selectedValue,
  lineDescription,
  initialSearch = '',
  onSelect,
  onClose,
}: {
  companyId: string;
  kind: PurchaseMasterKind;
  payable?: boolean | 'bank';
  selectedValue?: string;
  lineDescription?: string;
  initialSearch?: string;
  onSelect: (master: PurchaseMaster) => void;
  onClose: () => void;
}) {
  const label = payable === 'bank' ? 'Akun kas/bank' : names[kind];
  const [search, setSearch] = useState(initialSearch);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);
  const request = useRef(0);
  const results = useRef<HTMLUListElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<PurchaseMaster[]>([]);
  const [nextRows, setNextRows] = useState<PurchaseMaster[]>([]);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function find(nextPage: number, query: string, cached?: PurchaseMaster[]) {
    const current = ++request.current;
    setBusy(true);
    setError('');
    setNextRows([]);
    let items: PurchaseMaster[];
    try {
      items =
        cached ?? (await searchPurchaseMasters(companyId, kind, query, nextPage, payable)).items;
      if (current !== request.current) return;
      setAppliedSearch(query);
      setRows(items);
      results.current?.scrollTo({ top: 0 });
      setPage(nextPage);
    } catch (failure) {
      if (current !== request.current) return;
      setRows([]);
      setError(failure instanceof Error ? failure.message : 'Data Accurate belum dapat dimuat.');
      return;
    } finally {
      if (current === request.current) setBusy(false);
    }
    // A full page may be the last. Check ahead without blocking the current choices.
    if (items.length < pageSize || nextPage >= maxPage) return;
    try {
      const next = await searchPurchaseMasters(companyId, kind, query, nextPage + 1, payable);
      if (current !== request.current) return;
      const ids = new Set(items.map((item) => item.id));
      if (next.items.some((item) => !ids.has(item.id))) setNextRows(next.items);
    } catch {
      if (current === request.current)
        setError('Halaman berikutnya belum dapat diperiksa. Tekan Cari untuk mencoba lagi.');
    }
  }
  useEffect(() => {
    void find(1, initialSearch);
    return () => {
      request.current++;
    };
  }, []);
  async function choose(row: PurchaseMaster) {
    const current = ++request.current;
    setBusy(true);
    setError('');
    try {
      if (kind !== 'item') {
        onSelect(row);
        return;
      }
      const response = await purchaseMasterDetail(companyId, kind, row.id);
      if (current !== request.current) return;
      if (
        !response.items[0] ||
        (!response.items[0].unitName && response.items[0].itemType !== 'SERVICE')
      )
        throw new Error(
          'Barang belum memiliki satuan di Accurate. Lengkapi master barang terlebih dahulu.',
        );
      onSelect(response.items[0]);
    } catch (failure) {
      if (current !== request.current) return;
      setError(failure instanceof Error ? failure.message : 'Detail barang belum dapat dimuat.');
    } finally {
      if (current === request.current) setBusy(false);
    }
  }
  return (
    <Modal
      titleAction={
        <PVHelp
          guide="master"
          example={
            payable === 'bank'
              ? 'BCA'
              : {
                  vendor: 'PT ABC',
                  item: 'Kertas A4',
                  glaccount: 'Biaya operasional',
                  'payment-term': 'net 30',
                }[kind]
          }
        />
      }
      title={`Pilih ${label} Accurate`}
      onClose={onClose}
      className="flex max-h-[85dvh] w-[min(640px,calc(100vw-2rem))] flex-col overflow-y-auto"
    >
      <div className="flex min-h-0 flex-col gap-4 p-5 phone:p-3">
        {lineDescription && (
          <div className="intgrte-scrollbar max-h-24 shrink-0 overflow-y-auto rounded-md bg-muted px-3 py-2 text-sm wrap-anywhere">
            <span className="mb-1 block text-xs text-muted-foreground">Deskripsi PV</span>
            <span>{lineDescription}</span>
          </div>
        )}
        <Field>
          <FieldLabel htmlFor="purchase-master-search">Cari nama atau kode</FieldLabel>
          <form
            className="flex flex-row gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (!busy) void find(1, search.trim());
            }}
          >
            <InputGroup>
              <InputGroupInput
                ref={searchInput}
                id="purchase-master-search"
                value={search}
                maxLength={100}
                placeholder={`Cari ${label.toLocaleLowerCase('id-ID')}`}
                onChange={(event) => setSearch(event.target.value)}
              />
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
              {(search || appliedSearch) && (
                <InputGroupAddon align="inline-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Hapus pencarian"
                    disabled={busy}
                    onClick={() => {
                      setSearch('');
                      searchInput.current?.focus();
                      void find(1, '');
                    }}
                  >
                    <X />
                  </Button>
                </InputGroupAddon>
              )}
            </InputGroup>
            <Button type="submit" disabled={busy}>
              Cari
            </Button>
          </form>
        </Field>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <ul
          ref={results}
          aria-label={`Daftar ${label} Accurate`}
          aria-busy={busy}
          className="intgrte-scrollbar m-0 min-h-20 list-none overflow-y-auto rounded-lg border border-border p-0"
        >
          {rows.map((row) => {
            const selected = selectedValue === (kind === 'payment-term' ? row.name : row.id);
            return (
              <li key={row.id} className="border-b border-border last:border-0">
                <Button
                  type="button"
                  variant="ghost"
                  className="h-auto min-h-13 w-full justify-between gap-3 rounded-none px-4 py-3 text-left whitespace-normal focus-visible:ring-inset aria-current:bg-secondary aria-current:text-secondary-foreground"
                  aria-label={`Pilih ${row.name}`}
                  aria-description={row.code !== row.name ? row.code : undefined}
                  aria-current={selected ? 'true' : undefined}
                  disabled={busy}
                  onClick={() => void choose(row)}
                >
                  <span className="flex min-w-0 flex-col gap-1 wrap-anywhere">
                    {row.name}
                    {row.code !== row.name && (
                      <span className="text-xs font-normal text-muted-foreground">{row.code}</span>
                    )}
                  </span>
                  {selected ? (
                    <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold">
                      <Check aria-hidden /> Terpilih
                    </span>
                  ) : (
                    <ChevronRight className="text-muted-foreground" aria-hidden />
                  )}
                </Button>
              </li>
            );
          })}
          {!rows.length && (
            <li className="px-4 py-8 text-center text-sm text-muted-foreground" role="status">
              {busy
                ? 'Memuat data Accurate…'
                : error
                  ? 'Periksa koneksi Accurate, lalu coba kembali.'
                  : 'Tidak ada hasil yang sesuai.'}
            </li>
          )}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground" aria-live="polite">
            {busy ? 'Memuat…' : `Halaman ${page}`}
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              className="min-h-9"
              variant="outline"
              disabled={busy || page === 1}
              onClick={() => void find(page - 1, appliedSearch)}
            >
              Sebelumnya
            </Button>
            <Button
              type="button"
              size="sm"
              className="min-h-9"
              variant="outline"
              disabled={busy || !nextRows.length}
              onClick={() => void find(page + 1, appliedSearch, nextRows)}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
