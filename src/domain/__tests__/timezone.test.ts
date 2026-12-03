import {
  hoursInDay,
  isValidLocalTime,
  isValidTimeZone,
  localDateOf,
  minutesToTime,
  offsetMinutes,
  parseLocalTime,
  startOfDayInstant,
  timeToMinutes,
  zonedToInstant,
} from '../date/timezone';
import { d } from './fixtures';

const t = parseLocalTime;

describe('local time', () => {
  it('validates HH:MM', () => {
    expect(isValidLocalTime('00:00')).toBe(true);
    expect(isValidLocalTime('23:59')).toBe(true);
    expect(isValidLocalTime('24:00')).toBe(false);
    expect(isValidLocalTime('7:30')).toBe(false);
    expect(isValidLocalTime('12:60')).toBe(false);
  });

  it('converts to and from minutes, wrapping around midnight', () => {
    expect(timeToMinutes(t('07:45'))).toBe(465);
    expect(minutesToTime(465)).toBe('07:45');
    expect(minutesToTime(-15)).toBe('23:45');
    expect(minutesToTime(1440 + 5)).toBe('00:05');
  });
});

describe('time zones', () => {
  it('validates zone names', () => {
    expect(isValidTimeZone('Europe/Prague')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
  });

  it('assigns instants to the local calendar day', () => {
    const instant = Date.UTC(2026, 0, 1, 23, 30); // 23:30Z
    expect(localDateOf(instant, 'UTC')).toBe('2026-01-01');
    expect(localDateOf(instant, 'Europe/Prague')).toBe('2026-01-02');
    expect(localDateOf(instant, 'America/Los_Angeles')).toBe('2026-01-01');
    expect(localDateOf(Date.UTC(2026, 0, 1, 11, 0), 'Pacific/Kiritimati')).toBe('2026-01-02');
  });

  it('reports UTC offsets including DST', () => {
    expect(offsetMinutes(Date.UTC(2026, 0, 15), 'Europe/Prague')).toBe(60);
    expect(offsetMinutes(Date.UTC(2026, 6, 15), 'Europe/Prague')).toBe(120);
    expect(offsetMinutes(Date.UTC(2026, 6, 15), 'Asia/Kolkata')).toBe(330);
    expect(offsetMinutes(Date.UTC(2026, 0, 15), 'America/New_York')).toBe(-300);
  });
});

describe('zonedToInstant', () => {
  it('resolves ordinary wall times', () => {
    expect(zonedToInstant(d('2026-01-15'), t('08:00'), 'Europe/Prague')).toBe(Date.UTC(2026, 0, 15, 7, 0));
    expect(zonedToInstant(d('2026-07-15'), t('08:00'), 'Europe/Prague')).toBe(Date.UTC(2026, 6, 15, 6, 0));
  });

  it('moves times in the spring-forward gap past the jump', () => {
    // 2026-03-29 02:00 → 03:00 in Prague; 02:30 does not exist
    expect(zonedToInstant(d('2026-03-29'), t('02:30'), 'Europe/Prague')).toBe(Date.UTC(2026, 2, 29, 1, 30));
    expect(zonedToInstant(d('2026-03-29'), t('03:00'), 'Europe/Prague')).toBe(Date.UTC(2026, 2, 29, 1, 0));
  });

  it('picks the earlier instant during the fall-back hour', () => {
    // 2026-10-25 03:00 → 02:00 in Prague; 02:30 happens twice
    expect(zonedToInstant(d('2026-10-25'), t('02:30'), 'Europe/Prague')).toBe(Date.UTC(2026, 9, 25, 0, 30));
  });

  it('handles zones whose DST change happens at midnight', () => {
    // Chile (America/Santiago) springs forward at 24:00 on 2026-09-05 → 2026-09-06 starts at 01:00
    const start = startOfDayInstant(d('2026-09-06'), 'America/Santiago');
    expect(localDateOf(start, 'America/Santiago')).toBe('2026-09-06');
    expect(localDateOf(start - 1, 'America/Santiago')).toBe('2026-09-05');
  });

  it('round-trips with localDateOf for every day of a year', () => {
    for (const zone of ['Europe/Prague', 'America/New_York', 'Australia/Sydney', 'UTC']) {
      let date = d('2026-01-01');
      for (let i = 0; i < 365; i++) {
        const start = startOfDayInstant(date, zone);
        expect(localDateOf(start, zone)).toBe(date);
        expect(localDateOf(start - 1, zone)).not.toBe(date);
        date = localDateOf(start + 36 * 3_600_000, zone);
      }
    }
  });
});

describe('hoursInDay', () => {
  it('is 23 or 25 on DST days and 24 otherwise', () => {
    expect(hoursInDay(d('2026-03-29'), 'Europe/Prague')).toBe(23);
    expect(hoursInDay(d('2026-10-25'), 'Europe/Prague')).toBe(25);
    expect(hoursInDay(d('2026-06-01'), 'Europe/Prague')).toBe(24);
    expect(hoursInDay(d('2026-03-08'), 'America/New_York')).toBe(23);
    expect(hoursInDay(d('2026-03-29'), 'UTC')).toBe(24);
  });
});
