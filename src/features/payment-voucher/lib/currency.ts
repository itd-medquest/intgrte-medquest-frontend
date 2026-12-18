export const currencies = ['IDR', 'USD', 'EUR', 'GBP', 'CNY'] as const;
export type Currency = (typeof currencies)[number];
export const currencyOf = (value: { currency?: Currency }): Currency => value.currency ?? 'IDR';
export const fractionDigits = (currency: Currency) => (currency === 'IDR' ? 0 : 2);
export const roundAmount = (value: number, currency: Currency = 'IDR') => {
  const factor = currency === 'IDR' ? 1 : 100;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};
export const validAmount = (value: number, currency: Currency = 'IDR') =>
  Number.isFinite(value) &&
  Math.abs(value) <= 2147483647 &&
  Math.abs(value - roundAmount(value, currency)) < 0.0000001;
export const sumAmounts = (values: number[], currency: Currency = 'IDR') => {
  const factor = currency === 'IDR' ? 1 : 100;
  return values.reduce((sum, value) => sum + Math.round(value * factor), 0) / factor;
};

export const currencyLabels: Record<Currency, string> = {
  IDR: 'Rupiah',
  USD: 'Dollar AS',
  EUR: 'Euro',
  GBP: 'Poundsterling',
  CNY: 'Chinese Yuan',
};
export const currencyPrefix = (currency: Currency) =>
  ({ IDR: 'Rp', USD: 'USD', EUR: 'EUR', GBP: 'GBP', CNY: 'CNY' })[currency];
export function pvMoney(value: number, currency: Currency = 'IDR') {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency,
    currencyDisplay: currency === 'IDR' ? 'symbol' : 'code',
    minimumFractionDigits: fractionDigits(currency),
    maximumFractionDigits: fractionDigits(currency),
  }).format(value);
}
export function currencyTotals(values: { total: number; currency?: Currency }[]) {
  return currencies.map((currency) => ({
    currency,
    total: sumAmounts(
      values.filter((value) => currencyOf(value) === currency).map((value) => value.total),
      currency,
    ),
  }));
}
export const totalsLabel = (values: { total: number; currency?: Currency }[]) =>
  currencyTotals(values)
    .filter((value) => value.total !== 0)
    .map((value) => pvMoney(value.total, value.currency))
    .join(' · ') || pvMoney(0);
