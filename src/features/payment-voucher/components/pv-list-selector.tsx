'use client';
import mobile from './payment-voucher-mobile.module.css';
import { useState } from 'react';
import { Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { SelectField, SelectFieldOption } from '@/components/ui/select-field';
import { ImportPagination } from '@/components/ui/pagination';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { dateOnly } from '@/lib/format';
import type { Voucher } from '../types';
import { currencies, currencyOf, currencyPrefix, pvMoney } from '../lib/currency';
import { pvApprovalDate } from '../lib/list-document';
import { voucherInvoices } from '../lib/voucher-format';
import { PurchaseSyncBadge } from './purchase-sync-badge';

export function PVListSelector({
  vouchers,
  selected,
  onSelect,
}: {
  vouchers: Voucher[];
  selected: string[];
  onSelect: (ids: string[]) => void;
}) {
  const [search, setSearch] = useState('');
  const [currency, setCurrency] = useState('all');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const selectedIds = new Set(selected);
  const filtered = vouchers.filter(
    (voucher) =>
      (currency === 'all' || currencyOf(voucher) === currency) &&
      (filter === 'all' ||
        (filter === 'selected' ? selectedIds.has(voucher.id) : !selectedIds.has(voucher.id))) &&
      [
        voucher.number,
        voucher.referenceNumber,
        voucher.vendor,
        voucher.invoiceNumber,
        voucher.paidTo?.name,
        voucher.paidTo?.accountNumber,
      ]
        .join(' ')
        .toLocaleLowerCase('id-ID')
        .includes(search.trim().toLocaleLowerCase('id-ID')),
  );
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const rows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const selectable = rows.filter((row) => row.purchaseSync?.status === 'synced');
  const pageSelected = selectable.filter((row) => selectedIds.has(row.id)).length;
  function applySelection(ids: string[]) {
    onSelect(ids);
  }
  return (
    <Card className="min-w-0 shrink-0 overflow-hidden" aria-label="Pemilihan PV">
      <CardHeader className="flex-wrap gap-3">
        <div>
          <CardTitle>Pilih PV</CardTitle>
          <CardDescription>
            Pilihan tersimpan saat berpindah halaman atau memakai filter. Maksimal 100 PV per
            daftar.
          </CardDescription>
        </div>
        <Badge variant="secondary">
          {selected.length} dari {vouchers.length} PV dipilih
        </Badge>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 px-0 pb-0">
        <FieldGroup className="grid gap-4 px-5 mobile:px-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_1fr_1fr]">
          <Field>
            <FieldLabel htmlFor="pvl-search">Cari PV</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="pvl-search"
                placeholder="No. PV, invoice, vendor, penerima, atau rekening"
                value={search}
                maxLength={100}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
            </InputGroup>
          </Field>
          <Field>
            <FieldLabel htmlFor="pvl-currency-filter">Mata uang</FieldLabel>
            <SelectField
              id="pvl-currency-filter"
              value={currency}
              onValueChange={(value) => {
                setCurrency(value);
                setPage(1);
              }}
            >
              <SelectFieldOption value="all">Semua mata uang</SelectFieldOption>
              {currencies.map((code) => (
                <SelectFieldOption key={code} value={code}>
                  {currencyPrefix(code)}
                </SelectFieldOption>
              ))}
            </SelectField>
          </Field>
          <Field>
            <FieldLabel htmlFor="pvl-selection-filter">Status pilihan</FieldLabel>
            <SelectField
              id="pvl-selection-filter"
              value={filter}
              onValueChange={(value) => {
                setFilter(value);
                setPage(1);
              }}
            >
              <SelectFieldOption value="all">Semua PV</SelectFieldOption>
              <SelectFieldOption value="selected">Sudah dipilih</SelectFieldOption>
              <SelectFieldOption value="unselected">Belum dipilih</SelectFieldOption>
            </SelectField>
          </Field>
        </FieldGroup>
        <div className="intgrte-scrollbar max-h-[26rem] overflow-auto">
          <Table aria-label="Pilihan PV" className={mobile.picker}>
            <TableHeader className="sticky top-0 bg-popover">
              <TableRow>
                <TableHead>
                  <span className="hidden mobile:inline text-xs">Pilih semua di halaman ini</span>
                  <Checkbox
                    aria-label="Pilih semua PV pada halaman ini"
                    disabled={!selectable.length}
                    checked={
                      pageSelected === selectable.length && selectable.length > 0
                        ? true
                        : pageSelected
                          ? 'indeterminate'
                          : false
                    }
                    onCheckedChange={(checked) =>
                      applySelection(
                        checked === true
                          ? [...new Set([...selected, ...selectable.map((row) => row.id)])]
                          : selected.filter((id) => !rows.some((row) => row.id === id)),
                      )
                    }
                  />
                </TableHead>
                <TableHead>PV / Tanggal</TableHead>
                <TableHead>Vendor / Paid To</TableHead>
                <TableHead>Invoice</TableHead>
                <TableHead className="text-right">Nominal</TableHead>
                <TableHead>Rekening tujuan</TableHead>
                <TableHead>Sinkronisasi Accurate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((voucher) => {
                const approvedAt = pvApprovalDate(voucher);
                return (
                  <TableRow
                    key={voucher.id}
                    data-state={selectedIds.has(voucher.id) ? 'selected' : undefined}
                  >
                    <TableCell>
                      <Checkbox
                        aria-label={`Pilih ${voucher.vendor} / ${voucher.number}`}
                        checked={selectedIds.has(voucher.id)}
                        disabled={voucher.purchaseSync?.status !== 'synced'}
                        onCheckedChange={(checked) =>
                          applySelection(
                            checked === true
                              ? [...selected, voucher.id]
                              : selected.filter((id) => id !== voucher.id),
                          )
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <strong className="block whitespace-nowrap text-sm mobile:whitespace-normal mobile:text-xs mobile:text-primary">
                        {voucher.number}
                      </strong>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {approvedAt ? dateOnly(approvedAt) : 'Tanggal approval belum tercatat'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <strong className="block text-sm">{voucher.vendor}</strong>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {voucher.paidTo?.name || 'Penerima belum diisi'}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {voucherInvoices(voucher).length} invoice
                      <br />
                      {voucher.invoiceNumber}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-medium tabular-nums">
                      {pvMoney(voucher.total, currencyOf(voucher))}
                    </TableCell>
                    <TableCell>
                      <span className="block text-xs">{voucher.paidTo?.bank || 'Belum diisi'}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {voucher.paidTo?.accountNumber || '—'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <PurchaseSyncBadge sync={voucher.purchaseSync} />
                    </TableCell>
                  </TableRow>
                );
              })}
              {!rows.length && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                    {vouchers.length
                      ? 'Tidak ada PV yang sesuai dengan pencarian atau filter.'
                      : 'Belum ada PV dengan approval lengkap untuk PT ini.'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <ImportPagination
          page={currentPage}
          total={filtered.length}
          pageSize={pageSize}
          onPage={setPage}
          onPageSize={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          label="Pilihan PV"
        />
      </CardContent>
    </Card>
  );
}
