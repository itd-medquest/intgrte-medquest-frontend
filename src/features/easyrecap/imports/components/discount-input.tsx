'use client';

import { InputModeSwitch } from '@/components/ui/input-mode-switch';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { CurrencyInput } from '@/components/ui/currency-input';
import { discountForBase } from '@/features/easyrecap/invoices/utils/package-calculation';
import { money } from '@/lib/format';

export type DiscountDraft = {
  mode: 'percent' | 'amount';
  value: string;
  exactAmount?: number;
  basis?: number;
};
export function discountPayload(base: number, draft: DiscountDraft) {
  return draft.exactAmount !== undefined && draft.basis === base
    ? { discountAmount: draft.exactAmount }
    : draft.mode === 'amount'
      ? { discountAmount: Number(draft.value) }
      : { discountPercent: Number(draft.value) };
}

export function DiscountInput({
  base,
  value,
  onChange,
  disabled,
  label,
  id,
}: {
  base: number;
  value: DiscountDraft;
  onChange: (value: DiscountDraft) => void;
  disabled?: boolean;
  label: string;
  id?: string;
}) {
  const amount = discountForBase(base, discountPayload(base, value));
  const percent = base > 0 ? (amount / base) * 100 : 0;
  const alternative = value.mode === 'amount' ? 'percent' : 'amount';

  function switchFormat() {
    const valid =
      value.value.trim() !== '' && Number.isSafeInteger(amount) && Number.isFinite(percent);
    onChange({
      mode: alternative,
      value: valid ? String(alternative === 'amount' ? amount : Number(percent.toFixed(6))) : '',
      ...(valid ? { exactAmount: amount, basis: base } : {}),
    });
  }
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <InputModeSwitch
        data-discount-control=""
        current={value.mode === 'amount' ? 'Rp' : '%'}
        alternative={alternative === 'amount' ? 'Rp' : '%'}
        triggerLabel={`Jenis diskon ${label}: ${value.mode === 'amount' ? 'Nominal (Rp)' : 'Persentase (%)'}`}
        groupLabel={`Pilihan format diskon ${label}`}
        optionLabel={alternative === 'amount' ? 'Nominal (Rp)' : 'Persentase (%)'}
        disabled={disabled}
        onSwitch={switchFormat}
      >
        {(formatTrigger) =>
          value.mode === 'amount' ? (
            <CurrencyInput
              id={id}
              aria-label={`Diskon nominal ${label}`}
              fractionDigits={0}
              max={Math.min(2147483647, Math.max(0, base))}
              required
              value={value.value}
              disabled={disabled}
              showPrefix={false}
              suffix={formatTrigger}
              onValueChange={(next) => onChange({ mode: value.mode, value: next })}
            />
          ) : (
            <InputGroup>
              <InputGroupInput
                className="[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                id={id}
                aria-label={`Diskon persen ${label}`}
                type="number"
                min={0}
                max={100}
                step="any"
                required
                value={value.value}
                disabled={disabled}
                onChange={(event) => onChange({ mode: value.mode, value: event.target.value })}
              />
              <InputGroupAddon align="inline-end">{formatTrigger}</InputGroupAddon>
            </InputGroup>
          )
        }
      </InputModeSwitch>
      <p className="text-xs text-muted-foreground tabular-nums">
        {Number.isFinite(amount) && value.value.trim()
          ? value.mode === 'amount'
            ? `≈ ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 6 }).format(percent)}%`
            : money(amount)
          : '—'}
      </p>
    </div>
  );
}
