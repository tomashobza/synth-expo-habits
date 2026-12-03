import { parseLocalDate } from '@/domain/date/localDate';

import { cs } from '../cs';
import { describeSchedule, describeStreak } from '../describe';
import { en } from '../en';
import { formatLongDate, formatMonthYear, formatPercent, formatWeekdayShort } from '../format';
import { createTranslator, pluralCategory, resolveLocale, translate } from '../translate';

describe('catalogs', () => {
  it('cs translates every key with matching placeholders', () => {
    const placeholders = (m: unknown) =>
      [...JSON.stringify(m).matchAll(/\{(\w+)\}/g)]
        .map((x) => x[1])
        .filter((x, i, a) => a.indexOf(x) === i)
        .sort();
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(cs[key]).toBeDefined();
      expect([key, placeholders(cs[key])]).toEqual([key, placeholders(en[key])]);
    }
  });

  it('plural messages always have an `other` form', () => {
    for (const catalog of [en, cs]) {
      for (const m of Object.values(catalog)) if (typeof m !== 'string') expect(m.other).toBeTruthy();
    }
  });
});

describe('translate', () => {
  it('interpolates parameters and leaves unknown ones visible', () => {
    expect(translate('en', 'today.progress', { done: 2, total: 5 })).toBe('2 of 5 done');
    expect(translate('en', 'today.progress', { done: 2 })).toBe('2 of {total} done');
  });

  it('selects English plurals', () => {
    const t = createTranslator('en');
    expect(t('common.days', { count: 1 })).toBe('1 day');
    expect(t('common.days', { count: 0 })).toBe('0 days');
    expect(t('common.days', { count: 21 })).toBe('21 days');
  });

  it('selects Czech plurals', () => {
    const t = createTranslator('cs');
    expect(t('common.days', { count: 1 })).toBe('1 den');
    expect(t('common.days', { count: 3 })).toBe('3 dny');
    expect(t('common.days', { count: 5 })).toBe('5 dní');
    expect(t('common.days', { count: 0 })).toBe('0 dní');
    expect(t('backup.habitCount', { count: 22 })).toBe('22 návyků');
  });

  it('knows Czech plural categories', () => {
    expect([1, 2, 4, 5, 11, 1.5].map((n) => pluralCategory('cs', n))).toEqual([
      'one',
      'few',
      'few',
      'other',
      'other',
      'many',
    ]);
    expect([0, 1, 2].map((n) => pluralCategory('en', n))).toEqual(['other', 'one', 'other']);
  });

  it('formats numbers per locale', () => {
    expect(translate('cs', 'backup.habitCount', { count: 1500 })).toMatch(/^1\s500 návyků$/);
  });
});

describe('resolveLocale', () => {
  it('honours an explicit preference', () => {
    expect(resolveLocale('cs', ['en-US'])).toBe('cs');
  });

  it('uses the first supported device language', () => {
    expect(resolveLocale('system', ['de-DE', 'cs-CZ', 'en-US'])).toBe('cs');
    expect(resolveLocale('system', ['en_GB'])).toBe('en');
    expect(resolveLocale('system', ['ja', null])).toBe('en');
    expect(resolveLocale('system', [])).toBe('en');
  });
});

describe('formatting', () => {
  const day = parseLocalDate('2026-03-29');

  it('formats civil dates without zone drift', () => {
    expect(formatLongDate(day, 'en')).toBe('Sunday, March 29');
    expect(formatLongDate(day, 'cs')).toBe('neděle 29. března');
  });

  it('formats months, weekdays and percentages', () => {
    expect(formatMonthYear(2026, 2, 'en')).toBe('February 2026');
    expect(formatWeekdayShort(1, 'en')).toBe('Mon');
    expect(formatWeekdayShort(7, 'en')).toBe('Sun');
    expect(formatPercent(0.756, 'en')).toBe('76%');
    expect(formatPercent(null, 'en')).toBe('—');
  });
});

describe('describeSchedule', () => {
  const t = createTranslator('en');
  it('summarises each schedule kind', () => {
    expect(describeSchedule({ kind: 'daily' }, t, 'en', 1)).toBe('Every day');
    expect(describeSchedule({ kind: 'weekdays', days: [1, 2, 3, 4, 5] }, t, 'en', 1)).toBe('Weekdays');
    expect(describeSchedule({ kind: 'weekdays', days: [6, 7] }, t, 'en', 1)).toBe('Weekends');
    expect(describeSchedule({ kind: 'weekdays', days: [1, 3, 7] }, t, 'en', 1)).toBe('Every Mon, Wed, and Sun');
    expect(describeSchedule({ kind: 'weekdays', days: [1, 3, 7] }, t, 'en', 7)).toBe('Every Sun, Mon, and Wed');
    expect(describeSchedule({ kind: 'timesPerWeek', times: 1 }, t, 'en', 1)).toBe('Once a week');
    expect(describeSchedule({ kind: 'timesPerWeek', times: 3 }, t, 'en', 1)).toBe('3× a week');
  });

  it('describes streak units', () => {
    expect(describeStreak({ unit: 'weeks' }, 2, t)).toBe('2 weeks');
    expect(describeStreak({ unit: 'days' }, 1, t)).toBe('1 day');
  });
});
