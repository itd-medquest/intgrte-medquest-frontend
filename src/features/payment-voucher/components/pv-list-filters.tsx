'use client';
import { Search } from 'lucide-react';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { SelectField, SelectFieldOption } from '@/components/ui/select-field';
import type { PVCompany } from '../types';

export function PVListFilters({
  search,
  company,
  status,
  from,
  to,
  companies,
  statuses,
  onSearch,
  onCompany,
  onStatus,
  onPeriod,
  periodLabel,
}: {
  search: string;
  company: string;
  status: string;
  from: string;
  to: string;
  companies: PVCompany[];
  statuses: { value: string; label: string }[];
  onSearch: (value: string) => void;
  onCompany: (value: string) => void;
  onStatus: (value: string) => void;
  onPeriod: (range: { dateFrom: string; dateTo: string }) => void;
  periodLabel: string;
}) {
  return (
    <FieldGroup className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))] px-5">
      <Field>
        <FieldLabel htmlFor="pv-search">Cari dokumen</FieldLabel>
        <InputGroup>
          <InputGroupInput
            id="pv-search"
            placeholder="Nomor PV, invoice, vendor, atau PIC"
            maxLength={100}
            value={search}
            onChange={(event) => onSearch(event.target.value)}
          />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
      </Field>
      <Field>
        <FieldLabel htmlFor="pv-filter-company">Perusahaan</FieldLabel>
        <SelectField id="pv-filter-company" value={company} onValueChange={onCompany}>
          <SelectFieldOption value="all">Semua perusahaan</SelectFieldOption>
          {companies.map((item) => (
            <SelectFieldOption key={item.id} value={item.id}>
              {item.name}
            </SelectFieldOption>
          ))}
        </SelectField>
      </Field>
      <Field>
        <FieldLabel htmlFor="pv-period-filter">{periodLabel}</FieldLabel>
        <DateRangePicker
          id="pv-period-filter"
          heading={periodLabel}
          dateFrom={from}
          dateTo={to}
          onChange={onPeriod}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="pv-filter-status">Status dokumen</FieldLabel>
        <SelectField id="pv-filter-status" value={status} onValueChange={onStatus}>
          <SelectFieldOption value="all">Semua status</SelectFieldOption>
          {statuses.map((item) => (
            <SelectFieldOption key={item.value} value={item.value}>
              {item.label}
            </SelectFieldOption>
          ))}
        </SelectField>
      </Field>
    </FieldGroup>
  );
}
