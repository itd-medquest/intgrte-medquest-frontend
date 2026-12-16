const pvDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
export function matchesPVPeriod(at: string, from: string, to: string) {
  if (!from && !to) return true;
  const date = new Date(at);
  if (!Number.isFinite(date.getTime())) return false;
  const parts = pvDateFormatter.formatToParts(date);
  const day = ['year', 'month', 'day']
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join('-');
  return (!from || day >= from) && (!to || day <= to);
}
