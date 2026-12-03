import { toParts, type LocalDate, type Weekday } from '@/domain/date/localDate';

import type { Locale } from './translate';

// note: civil dates are rendered as UTC so the device zone can never shift the day
const asUtcDate = (date: LocalDate) => {
  const { year, month, day } = toParts(date);
  return new Date(Date.UTC(year, month - 1, day));
};

const cache = new Map<string, Intl.DateTimeFormat>();
function fmt(locale: Locale, options: Intl.DateTimeFormatOptions, timeZone = 'UTC'): Intl.DateTimeFormat {
  const key = `${locale}|${timeZone}|${JSON.stringify(options)}`;
  let f = cache.get(key);
  if (!f) cache.set(key, (f = new Intl.DateTimeFormat(locale, { ...options, timeZone })));
  return f;
}

export function formatLongDate(date: LocalDate, locale: Locale): string {
  return fmt(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(asUtcDate(date));
}

export function formatMediumDate(date: LocalDate, locale: Locale): string {
  return fmt(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(asUtcDate(date));
}

export function formatMonthYear(year: number, month: number, locale: Locale): string {
  return fmt(locale, { month: 'long', year: 'numeric' }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export function formatMonthShort(month: number, locale: Locale): string {
  return fmt(locale, { month: 'short' }).format(new Date(Date.UTC(2026, month - 1, 1)));
}

// 2026-01-05 is a Monday, so 2026-01-(4 + weekday) has ISO weekday `weekday`
const weekdayDate = (weekday: Weekday) => new Date(Date.UTC(2026, 0, 4 + weekday));

export function formatWeekdayShort(weekday: Weekday, locale: Locale): string {
  return fmt(locale, { weekday: 'short' }).format(weekdayDate(weekday));
}

export function formatWeekdayNarrow(weekday: Weekday, locale: Locale): string {
  return fmt(locale, { weekday: 'narrow' }).format(weekdayDate(weekday));
}

export function formatDateTime(instant: number, locale: Locale, timeZone: string): string {
  return fmt(locale, { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, timeZone).format(
    new Date(instant),
  );
}

export function formatPercent(ratio: number | null, locale: Locale): string {
  if (ratio === null) return '—';
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(ratio);
}

/** Joins items as a localized list ("Mon, Wed and Fri"). */
export function formatList(items: readonly string[], locale: Locale): string {
  if (typeof Intl.ListFormat === 'function') {
    return new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items);
  }
  return items.join(', ');
}
