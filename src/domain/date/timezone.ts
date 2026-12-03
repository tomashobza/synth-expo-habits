import { addDays, fromParts, toParts, type LocalDate } from './localDate';

/** Wall-clock time as `HH:MM` (24h). */
export type LocalTime = string & { readonly __brand: 'LocalTime' };

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidLocalTime(value: unknown): value is LocalTime {
  return typeof value === 'string' && TIME_PATTERN.test(value);
}

export function parseLocalTime(value: string): LocalTime {
  if (!isValidLocalTime(value)) throw new RangeError(`Invalid local time: "${value}"`);
  return value;
}

export function timeToMinutes(time: LocalTime): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}

export function minutesToTime(minutes: number): LocalTime {
  const m = ((minutes % 1440) + 1440) % 1440;
  return parseLocalTime(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatterCache.set(timeZone, f);
  }
  return f;
}

export interface ZonedParts {
  date: LocalDate;
  hour: number;
  minute: number;
  second: number;
}

export function zonedParts(instant: Date | number, timeZone: string): ZonedParts {
  const parts = formatterFor(timeZone).formatToParts(new Date(instant));
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  return {
    date: fromParts({ year: get('year'), month: get('month'), day: get('day') }),
    // note: some ICU builds still emit "24" for midnight even with h23
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second'),
  };
}

/** The calendar day an instant falls on in `timeZone`. */
export function localDateOf(instant: Date | number, timeZone: string): LocalDate {
  return zonedParts(instant, timeZone).date;
}

/** Offset of `timeZone` from UTC at `instant`, in minutes (e.g. +60 for CET). */
export function offsetMinutes(instant: number, timeZone: string): number {
  const p = zonedParts(instant, timeZone);
  const { year, month, day } = toParts(p.date);
  const asUtc = Date.UTC(year, month - 1, day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(instant / 1000) * 1000) / 60000);
}

/**
 * The instant at which the wall clock in `timeZone` shows `date time`.
 *
 * Times skipped by a DST jump resolve to the same offset as before the jump
 * (02:30 on a spring-forward night becomes 03:30); ambiguous times during the
 * fall-back hour resolve to the earlier instant.
 */
export function zonedToInstant(date: LocalDate, time: LocalTime, timeZone: string): number {
  const { year, month, day } = toParts(date);
  const minutes = timeToMinutes(time);
  const wallAsUtc = Date.UTC(year, month - 1, day, Math.floor(minutes / 60), minutes % 60);
  const before = offsetMinutes(wallAsUtc - 86_400_000, timeZone);
  const after = offsetMinutes(wallAsUtc + 86_400_000, timeZone);
  const candidates = [...new Set([before, after])].map((o) => wallAsUtc - o * 60_000);
  const exact = candidates.filter((c) => offsetMinutes(c, timeZone) * 60_000 === wallAsUtc - c).sort((a, b) => a - b);
  if (exact.length > 0) return exact[0]!;
  return wallAsUtc - before * 60_000;
}

/** Start of the given calendar day in `timeZone`, as an epoch-ms instant. */
export function startOfDayInstant(date: LocalDate, timeZone: string): number {
  return zonedToInstant(date, parseLocalTime('00:00'), timeZone);
}

/** Length of a calendar day in hours (23 or 25 on DST transition days). */
export function hoursInDay(date: LocalDate, timeZone: string): number {
  return (startOfDayInstant(addDays(date, 1), timeZone) - startOfDayInstant(date, timeZone)) / 3_600_000;
}

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}
