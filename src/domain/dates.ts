const DAY = 86_400_000;

export function addDays(iso: string, days: number): string {
  return new Date(new Date(iso).getTime() + days * DAY).toISOString();
}

/** Adds working days, skipping Saturdays and Sundays. */
export function addWorkingDays(iso: string, days: number): string {
  const date = new Date(iso);
  let left = days;
  while (left > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    const day = date.getUTCDay();
    if (day !== 0 && day !== 6) left -= 1;
  }
  return date.toISOString();
}

/** Whole calendar days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  const start = Date.UTC(...ymd(from));
  const end = Date.UTC(...ymd(to));
  return Math.round((end - start) / DAY);
}

function ymd(iso: string): [number, number, number] {
  const d = new Date(iso);
  return [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()];
}

const SHORT = new Intl.DateTimeFormat('en-CA', {
  month: 'short',
  day: 'numeric',
  timeZone: 'America/Edmonton',
});
const LONG = new Intl.DateTimeFormat('en-CA', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'America/Edmonton',
});
const TIME = new Intl.DateTimeFormat('en-CA', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'America/Edmonton',
});

export const shortDate = (iso: string) => SHORT.format(new Date(iso));
export const longDate = (iso: string) => LONG.format(new Date(iso));
export const dateTime = (iso: string) => TIME.format(new Date(iso));

/** "today", "tomorrow", "in 3 days", "2 days ago". */
export function relativeDay(iso: string, now: string): string {
  const d = daysBetween(now, iso);
  if (d === 0) return 'today';
  if (d === 1) return 'tomorrow';
  if (d === -1) return 'yesterday';
  return d > 0 ? `in ${d} days` : `${-d} days ago`;
}
