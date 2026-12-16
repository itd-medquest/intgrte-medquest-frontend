'use client';
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Modal } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupInput, InputGroupAddon } from '@/components/ui/input-group';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { searchPurchaseMasters, purchaseMasterDetail } from '../services/payment-voucher-api';
import type { PurchaseMaster, PurchaseMasterKind } from '../purchase-types';
const names = {
  vendor: 'Pemasok',
  item: 'Barang & Jasa',
  glaccount: 'Akun perkiraan',
  'payment-term': 'Syarat pembayaran',
};
export function PurchaseMasterPicker({
  companyId,
  kind,
  initialSearch = '',
  onSelect,
  onClose,
}: {
  companyId: string;
  kind: PurchaseMasterKind;
  initialSearch?: string;
  onSelect: (master: PurchaseMaster) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState(initialSearch);
  const [rows, setRows] = useState<PurchaseMaster[]>([]);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function find(nextPage: number, query = search) {
    setBusy(true);
    setError('');
    try {
      const result = await searchPurchaseMasters(companyId, kind, query, nextPage);
      setRows(result.items);
      setPage(nextPage);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Data Accurate belum dapat dimuat.');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void find(1, initialSearch);
  }, []);
  async function choose(row: PurchaseMaster) {
    setBusy(true);
    setError('');
    try {
      if (kind !== 'item') {
        onSelect(row);
        return;
      }
      const response = await purchaseMasterDetail(companyId, kind, row.id);
      if (
        !response.items[0] ||
        (!response.items[0].unitName && response.items[0].itemType !== 'SERVICE')
      )
        throw new Error(
          'Barang belum memiliki satuan di Accurate. Lengkapi master barang terlebih dahulu.',
        );
      onSelect(response.items[0]);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Detail barang belum dapat dimuat.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={`Pilih ${names[kind]} Accurate`}
      onClose={onClose}
      className="flex max-h-[85dvh] w-[min(840px,calc(100vw-2rem))] flex-col overflow-hidden"
    >
      <div className="flex min-h-0 flex-col gap-4 p-5">
        <Field>
          <FieldLabel htmlFor="purchase-master-search">Cari nama atau kode</FieldLabel>
          <div className="flex gap-2">
            <InputGroup>
              <InputGroupInput
                id="purchase-master-search"
                value={search}
                maxLength={100}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    void find(1);
                  }
                }}
              />
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
            </InputGroup>
            <Button type="button" variant="outline" disabled={busy} onClick={() => void find(1)}>
              Cari
            </Button>
          </div>
        </Field>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <div
          className="intgrte-scrollbar min-h-0 overflow-auto rounded-xl border border-border"
          aria-busy={busy}
        >
          <Table aria-label={`Daftar ${names[kind]} Accurate`}>
            <TableHeader>
              <TableRow>
                <TableHead>Kode</TableHead>
                <TableHead>Nama</TableHead>
                <TableHead>
                  <span className="sr-only">Aksi</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="whitespace-nowrap">{row.code}</TableCell>
                  <TableCell>{row.name}</TableCell>
                  <TableCell>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void choose(row)}
                    >
                      Pilih <span className="sr-only">{row.name}</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {!rows.length && (
                <TableRow>
                  <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                    {busy
                      ? 'Memuat data Accurate…'
                      : error
                        ? 'Periksa koneksi Accurate, lalu coba kembali.'
                        : 'Tidak ada hasil yang sesuai.'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">Halaman {page}</span>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy || page === 1}
              onClick={() => void find(page - 1)}
            >
              Sebelumnya
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy || !rows.length}
              onClick={() => void find(page + 1)}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
