'use client';

import { useState, type AriaAttributes } from 'react';
import { format, parseISO, isValid } from 'date-fns';
import { id as locale } from 'date-fns/locale';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { Button } from './button';
import { Calendar } from './calendar';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

type DatePickerProps = AriaAttributes & {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
};

export function DatePicker({ id, value, onChange, disabled, required, ...aria }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const parsed = parseISO(value);
  const selected = isValid(parsed) ? parsed : undefined;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      {required && (
        <input
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          required
          disabled={disabled}
          value={selected ? value : ''}
          onChange={() => {}}
          onInvalid={(event) => {
            event.preventDefault();
            setOpen(true);
          }}
        />
      )}
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          id={id}
          className="h-10.5 w-full min-w-0 justify-between gap-1 px-3"
          disabled={disabled}
          {...aria}
        >
          <span className="flex min-w-0 items-center gap-2">
            <CalendarDays aria-hidden="true" />
            {selected ? format(selected, 'd MMM yyyy', { locale }) : 'Pilih tanggal'}
          </span>
          <ChevronDown data-icon="inline-end" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-3" align="start">
        <Calendar
          mode="single"
          locale={locale}
          selected={selected}
          defaultMonth={selected}
          autoFocus
          onSelect={(date) => {
            if (!date) return;
            onChange(format(date, 'yyyy-MM-dd'));
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
