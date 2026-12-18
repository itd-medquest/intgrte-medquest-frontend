import { money } from '@/lib/format';

/** Format monetary values in legacy activity notes without changing saved audit records. */
export function activityNote(note: string) {
  const amount = (digits: string, fallback = digits) => {
    const value = Number(digits);
    return Number.isSafeInteger(value) ? money(value) : fallback;
  };
  return note
    .replace(/\bIDR(?=[ \u00a0]+-?\d)/g, 'Rp')
    .replace(
      /(\b(?:total PV|total invoice sumber)\s+)(\d+)(?!\d|[.,]\d)/gi,
      (_match, label: string, digits: string) => `${label}${amount(digits)}`,
    )
    .replace(/\bRp[ \u00a0]*(\d+)(?!\d|[.,]\d)/g, (match, digits: string) => amount(digits, match));
}
