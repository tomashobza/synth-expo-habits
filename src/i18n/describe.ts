import type { Weekday } from '@/domain/date/localDate';
import type { Schedule } from '@/domain/habit';
import { orderedWeekdays } from '@/domain/heatmap';
import type { StreakSummary } from '@/domain/streaks';

import { formatList, formatWeekdayShort } from './format';
import type { Locale, Translate } from './translate';

const sameDays = (a: readonly Weekday[], b: readonly Weekday[]) =>
  a.length === b.length && a.every((d) => b.includes(d));

export function describeSchedule(schedule: Schedule, t: Translate, locale: Locale, weekStart: Weekday): string {
  switch (schedule.kind) {
    case 'daily':
      return t('schedule.summary.daily');
    case 'weekdays': {
      if (sameDays(schedule.days, [1, 2, 3, 4, 5])) return t('schedule.summary.workdays');
      if (sameDays(schedule.days, [6, 7])) return t('schedule.summary.weekends');
      const days = orderedWeekdays(weekStart).filter((d) => schedule.days.includes(d));
      return t('schedule.summary.weekdays', {
        days: formatList(
          days.map((d) => formatWeekdayShort(d, locale)),
          locale,
        ),
      });
    }
    case 'timesPerWeek':
      return t('schedule.summary.timesPerWeek', { count: schedule.times });
  }
}

export function describeStreak(streak: Pick<StreakSummary, 'unit'>, count: number, t: Translate): string {
  return t(streak.unit === 'weeks' ? 'common.weeks' : 'common.days', { count });
}
