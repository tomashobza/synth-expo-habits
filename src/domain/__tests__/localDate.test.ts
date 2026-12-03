import {
  addDays,
  addMonths,
  dateRange,
  daysInMonth,
  diffDays,
  endOfMonth,
  fromEpochDay,
  isLeapYear,
  isValidLocalDate,
  parseLocalDate,
  startOfMonth,
  startOfWeek,
  toEpochDay,
  weekdayOf,
} from '../date/localDate';
import { d } from './fixtures';

describe('validation', () => {
  it.each(['2026-01-01', '2024-02-29', '2000-02-29', '1999-12-31'])('accepts %s', (s) => {
    expect(isValidLocalDate(s)).toBe(true);
  });

  it.each([
    '2026-1-01',
    '2026-13-01',
    '2026-00-10',
    '2023-02-29',
    '1900-02-29',
    '2026-04-31',
    '',
    'x',
    '2026-01-01T00:00',
  ])('rejects %s', (s) => {
    expect(isValidLocalDate(s)).toBe(false);
  });

  it('rejects non-strings', () => {
    expect(isValidLocalDate(20260101)).toBe(false);
    expect(isValidLocalDate(null)).toBe(false);
  });

  it('parseLocalDate throws with the offending value', () => {
    expect(() => parseLocalDate('2026-02-30')).toThrow('"2026-02-30"');
  });
});

describe('leap years and month lengths', () => {
  it('follows Gregorian rules', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
  });

  it('knows month lengths', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => daysInMonth(2026, m))).toEqual([
      31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
    ]);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(() => daysInMonth(2026, 13)).toThrow(RangeError);
  });
});

describe('epoch days', () => {
  it('anchors 1970-01-01 to 0', () => {
    expect(toEpochDay(d('1970-01-01'))).toBe(0);
    expect(fromEpochDay(0)).toBe('1970-01-01');
  });

  it('matches Date.UTC for years 0100-9900', () => {
    for (let n = -700_000; n <= 2_900_000; n += 997) {
      const iso = new Date(n * 86_400_000).toISOString().slice(0, 10);
      expect(fromEpochDay(n)).toBe(iso);
      expect(toEpochDay(d(iso))).toBe(n);
    }
  });
});

describe('arithmetic', () => {
  it('adds days across month, year and leap boundaries', () => {
    expect(addDays(d('2026-01-31'), 1)).toBe('2026-02-01');
    expect(addDays(d('2025-12-31'), 1)).toBe('2026-01-01');
    expect(addDays(d('2024-02-28'), 1)).toBe('2024-02-29');
    expect(addDays(d('2024-03-01'), -1)).toBe('2024-02-29');
    expect(addDays(d('2026-03-01'), -1)).toBe('2026-02-28');
  });

  it('is not affected by DST transitions', () => {
    // Europe/Prague springs forward 2026-03-29 and falls back 2026-10-25
    expect(addDays(d('2026-03-28'), 1)).toBe('2026-03-29');
    expect(addDays(d('2026-03-29'), 1)).toBe('2026-03-30');
    expect(diffDays(d('2026-03-01'), d('2026-04-01'))).toBe(31);
    expect(diffDays(d('2026-10-01'), d('2026-11-01'))).toBe(31);
  });

  it('diffDays is signed', () => {
    expect(diffDays(d('2026-01-10'), d('2026-01-01'))).toBe(-9);
  });

  it('adds months clamping to the end of shorter months', () => {
    expect(addMonths(d('2026-01-31'), 1)).toBe('2026-02-28');
    expect(addMonths(d('2024-01-31'), 1)).toBe('2024-02-29');
    expect(addMonths(d('2026-03-15'), -3)).toBe('2025-12-15');
    expect(addMonths(d('2026-12-01'), 13)).toBe('2028-01-01');
  });

  it('builds inclusive ranges', () => {
    expect(dateRange(d('2026-02-27'), d('2026-03-02'))).toEqual([
      '2026-02-27',
      '2026-02-28',
      '2026-03-01',
      '2026-03-02',
    ]);
    expect(dateRange(d('2026-03-02'), d('2026-03-01'))).toEqual([]);
  });
});

describe('weeks and months', () => {
  it('computes ISO weekdays', () => {
    expect(weekdayOf(d('1970-01-01'))).toBe(4);
    expect(weekdayOf(d('2026-01-05'))).toBe(1);
    expect(weekdayOf(d('2026-01-11'))).toBe(7);
    expect(weekdayOf(d('1969-12-28'))).toBe(7);
  });

  it('finds the start of the week for Monday and Sunday starts', () => {
    expect(startOfWeek(d('2026-01-07'), 1)).toBe('2026-01-05');
    expect(startOfWeek(d('2026-01-05'), 1)).toBe('2026-01-05');
    expect(startOfWeek(d('2026-01-11'), 1)).toBe('2026-01-05');
    expect(startOfWeek(d('2026-01-07'), 7)).toBe('2026-01-04');
    expect(startOfWeek(d('2026-01-04'), 7)).toBe('2026-01-04');
  });

  it('finds month bounds', () => {
    expect(startOfMonth(d('2024-02-17'))).toBe('2024-02-01');
    expect(endOfMonth(d('2024-02-17'))).toBe('2024-02-29');
  });
});
