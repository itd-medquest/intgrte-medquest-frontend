'use client';

import { useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from './input-group';

/** Canonical values use a decimal point; the editable display uses Indonesian separators. */
function displayCurrency(value: string) {
  if (!value) return '';
  const [whole, fraction] = value.split('.');
  return (
    whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (fraction === undefined ? '' : `,${fraction}`)
  );
}

type CurrencyInputProps = Omit<
  ComponentProps<typeof InputGroupInput>,
  'type' | 'value' | 'onChange' | 'min' | 'max' | 'step' | 'inputMode'
> & {
  value: string;
  onValueChange: (value: string) => void;
  fractionDigits?: number;
  min?: number;
  max?: number;
  suffix?: ReactNode;
  showPrefix?: boolean;
  prefix?: string;
};

export function CurrencyInput({
  value,
  onValueChange,
  fractionDigits = 6,
  min = 0,
  max = 2147483647,
  disabled,
  className,
  onKeyDown,
  onPaste,
  suffix,
  showPrefix = true,
  prefix = 'Rp',
  ...props
}: CurrencyInputProps) {
  const input = useRef<HTMLInputElement>(null);
  const selection = useRef<number | null>(null);
  const [pendingMinus, setPendingMinus] = useState(false);
  const display = displayCurrency(
    pendingMinus && min < 0 && (!value || Number(value) === 0) && !value.startsWith('-')
      ? '-' + value
      : value,
  );

  useLayoutEffect(() => {
    const control = input.current;
    if (!control) return;
    const number = Number(value);
    control.setCustomValidity(
      value && (!Number.isFinite(number) || number < min || number > max)
        ? 'Nominal di luar batas yang diizinkan.'
        : '',
    );
    if (selection.current !== null && document.activeElement === control) {
      control.setSelectionRange(selection.current, selection.current);
      selection.current = null;
    }
  });

  function commit(text: string, caret: number) {
    const amount =
      prefix === 'CNY' ? text.replace(/^\s*(-?)\s*(?:CNY|RMB|CN[¥￥]|[¥￥])\s*/i, '$1') : text;
    const clean = amount
      .replace(/\u2212/g, '-')
      .replace(/^\s*(-?)\s*(?:Rp|IDR|USD|EUR|GBP|US\$|[$\u20ac\u00a3])\s*/i, '$1')
      .replace(/\s/g, '');
    if (
      !(min < 0 ? /^-?[\d.,]*$/ : /^[\d.,]*$/).test(clean) ||
      (clean.match(/,/g)?.length ?? 0) > 1
    )
      return;
    const negative = clean.startsWith('-');
    const raw = clean.replace(/^-/, '').replace(/\./g, '').replace(',', '.');
    const [whole, fraction] = raw.split('.');
    if ((fraction?.length ?? 0) > fractionDigits) return;
    const unsigned =
      (whole.replace(/^0+(?=\d)/, '') || (fraction !== undefined ? '0' : '')) +
      (fraction === undefined ? '' : `.${fraction}`);
    const normalized = unsigned ? (negative ? '-' : '') + unsigned : '';
    setPendingMinus(negative && (!unsigned || Number(unsigned) === 0));
    // Restore the logical digit position after grouping separators have been inserted.
    const logicalPosition =
      text.slice(0, caret).replace(/[^\d,]/g, '').length +
      (!whole && fraction !== undefined && caret > 0 ? 1 : 0);
    const formatted = displayCurrency(normalized || (negative ? '-' : ''));
    let position = formatted.startsWith('-') && caret > 0 ? 1 : 0;
    let logical = 0;
    while (position < formatted.length && logical < logicalPosition) {
      if (/[\d,]/.test(formatted[position])) logical++;
      position++;
    }
    selection.current = position;
    onValueChange(normalized);
  }

  return (
    <InputGroup className={className}>
      {showPrefix && (
        <InputGroupAddon align="inline-start">
          <InputGroupText aria-hidden="true">{prefix}</InputGroupText>
        </InputGroupAddon>
      )}
      <InputGroupInput
        {...props}
        ref={input}
        type="text"
        inputMode={fractionDigits ? 'decimal' : 'numeric'}
        disabled={disabled}
        value={display}
        onChange={(event) => commit(event.target.value, event.target.selectionStart ?? 0)}
        onPaste={(event) => {
          onPaste?.(event);
          if (event.defaultPrevented) return;
          const text = event.clipboardData.getData('text').trim();
          // Also accept an unformatted decimal from a spreadsheet/API when unambiguous.
          const localized =
            /^-?\d+\.\d+$/.test(text) && text.split('.')[1].length !== 3
              ? text.replace('.', ',')
              : text;
          event.preventDefault();
          const control = event.currentTarget;
          const start = control.selectionStart ?? 0;
          const end = control.selectionEnd ?? start;
          commit(
            display.slice(0, start) + localized + display.slice(end),
            start + localized.length,
          );
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented) return;
          const control = event.currentTarget;
          const start = control.selectionStart ?? 0;
          const end = control.selectionEnd ?? start;
          if (fractionDigits > 0 && event.key === '.' && !event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            commit(display.slice(0, start) + ',' + display.slice(end), start + 1);
            return;
          }
          if (start !== end) return;
          // Deleting a grouping separator should remove a digit rather than trap the caret.
          if (event.key === 'Backspace' && display[start - 1] === '.') {
            event.preventDefault();
            commit(display.slice(0, start - 2) + display.slice(start), start - 2);
          } else if (event.key === 'Delete' && display[start] === '.') {
            event.preventDefault();
            commit(display.slice(0, start) + display.slice(start + 2), start);
          }
        }}
      />
      {suffix && <InputGroupAddon align="inline-end">{suffix}</InputGroupAddon>}
    </InputGroup>
  );
}
