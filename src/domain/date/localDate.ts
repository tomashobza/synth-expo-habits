/**
 * Civil (calendar) dates as `YYYY-MM-DD` strings.
 *
 * Habits are tracked per calendar day in the user's zone, so all day arithmetic
 * happens on civil dates converted to an epoch-day number. This never touches
 * `Date` in local time, which is what makes it immune to DST shifts.
 */
export type LocalDate = string & { readonly __brand: 'LocalDate' };

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

const PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month < 1 || month > 12) throw new RangeError(`Invalid month: ${month}`);
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function isValidLocalDate(value: unknown): value is LocalDate {
  if (typeof value !== 'string') return false;
  const m = PATTERN.exec(value);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

export function parseLocalDate(value: string): LocalDate {
  if (!isValidLocalDate(value)) throw new RangeError(`Invalid local date: "${value}"`);
  return value;
}

export function toParts(date: LocalDate): DateParts {
  return {
    year: Number(date.slice(0, 4)),
    month: Number(date.slice(5, 7)),
    day: Number(date.slice(8, 10)),
  };
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

export function fromParts({ year, month, day }: DateParts): LocalDate {
  const value = `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
  return parseLocalDate(value);
}

// note: Howard Hinnant's days_from_civil; exact for the proleptic Gregorian calendar.
export function toEpochDay(date: LocalDate): number {
  const { year, month, day } = toParts(date);
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = (month + 9) % 12;
  const doy = Math.floor((153 * mp + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function fromEpochDay(epochDay: number): LocalDate {
  const z = epochDay + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return fromParts({ year, month, day });
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return fromEpochDay(toEpochDay(date) + days);
}

/** Whole days from `a` to `b` (positive when `b` is later). */
export function diffDays(a: LocalDate, b: LocalDate): number {
  return toEpochDay(b) - toEpochDay(a);
}

export function compareLocalDates(a: LocalDate, b: LocalDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function minDate(a: LocalDate, b: LocalDate): LocalDate {
  return a <= b ? a : b;
}

export function maxDate(a: LocalDate, b: LocalDate): LocalDate {
  return a >= b ? a : b;
}

export function weekdayOf(date: LocalDate): Weekday {
  // note: epoch day 0 (1970-01-01) was a Thursday
  const dow = (((toEpochDay(date) + 3) % 7) + 7) % 7;
  return (dow + 1) as Weekday;
}

/** First day of the week containing `date`, for a week starting on `weekStart`. */
export function startOfWeek(date: LocalDate, weekStart: Weekday = 1): LocalDate {
  const offset = (weekdayOf(date) - weekStart + 7) % 7;
  return addDays(date, -offset);
}

export function startOfMonth(date: LocalDate): LocalDate {
  const { year, month } = toParts(date);
  return fromParts({ year, month, day: 1 });
}

export function endOfMonth(date: LocalDate): LocalDate {
  const { year, month } = toParts(date);
  return fromParts({ year, month, day: daysInMonth(year, month) });
}

export function addMonths(date: LocalDate, months: number): LocalDate {
  const { year, month, day } = toParts(date);
  const index = year * 12 + (month - 1) + months;
  const y = Math.floor(index / 12);
  const m = index - y * 12 + 1;
  return fromParts({ year: y, month: m, day: Math.min(day, daysInMonth(y, m)) });
}

/** Inclusive range of dates from `start` to `end`; empty when `end < start`. */
export function dateRange(start: LocalDate, end: LocalDate): LocalDate[] {
  const from = toEpochDay(start);
  const to = toEpochDay(end);
  const out: LocalDate[] = [];
  for (let d = from; d <= to; d++) out.push(fromEpochDay(d));
  return out;
}

export function isBetween(date: LocalDate, start: LocalDate, end: LocalDate): boolean {
  return date >= start && date <= end;
}
