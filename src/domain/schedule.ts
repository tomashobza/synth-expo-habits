import {
  addDays,
  dateRange,
  diffDays,
  maxDate,
  startOfWeek,
  weekdayOf,
  type LocalDate,
  type Weekday,
} from './date/localDate';
import type { Habit, Schedule } from './habit';

/** Whether a specific calendar day is one the habit is expected on. */
export function isScheduledOn(schedule: Schedule, date: LocalDate): boolean {
  switch (schedule.kind) {
    case 'daily':
      return true;
    case 'weekdays':
      return schedule.days.includes(weekdayOf(date));
    case 'timesPerWeek':
      // any day can be used towards the weekly quota
      return true;
  }
}

export function isDayBased(schedule: Schedule): schedule is Exclude<Schedule, { kind: 'timesPerWeek' }> {
  return schedule.kind !== 'timesPerWeek';
}

export function scheduledDaysPerWeek(schedule: Schedule): number {
  switch (schedule.kind) {
    case 'daily':
      return 7;
    case 'weekdays':
      return schedule.days.length;
    case 'timesPerWeek':
      return schedule.times;
  }
}

/**
 * Quota for a week that is only partly inside the tracked window
 * (habit created mid-week, or the stats window starting mid-week).
 */
export function proratedWeeklyTarget(times: number, daysAvailable: number): number {
  if (daysAvailable <= 0) return 0;
  if (daysAvailable >= 7) return times;
  return Math.min(daysAvailable, Math.ceil((times * daysAvailable) / 7));
}

export interface WeekProgress {
  weekStart: LocalDate;
  done: number;
  target: number;
}

/** Progress for the week containing `date`, for "N times per week" habits. */
export function weekProgress(
  habit: Pick<Habit, 'schedule' | 'startDate'>,
  done: ReadonlySet<LocalDate>,
  date: LocalDate,
  weekStart: Weekday,
): WeekProgress {
  const ws = startOfWeek(date, weekStart);
  const we = addDays(ws, 6);
  const from = maxDate(ws, habit.startDate);
  const count = dateRange(from, we).filter((d) => done.has(d)).length;
  const times = habit.schedule.kind === 'timesPerWeek' ? habit.schedule.times : scheduledDaysPerWeek(habit.schedule);
  const daysAvailable = from > we ? 0 : diffDays(from, we) + 1;
  return { weekStart: ws, done: count, target: proratedWeeklyTarget(times, daysAvailable) };
}

/** Scheduled days of a day-based habit inside `[start, end]`, clipped to its start date. */
export function scheduledDatesBetween(
  habit: Pick<Habit, 'schedule' | 'startDate'>,
  start: LocalDate,
  end: LocalDate,
): LocalDate[] {
  const from = maxDate(start, habit.startDate);
  return dateRange(from, end).filter((d) => isScheduledOn(habit.schedule, d));
}

export type TodayStatus =
  | { kind: 'due'; done: boolean }
  | { kind: 'weekly'; done: boolean; progress: WeekProgress }
  | { kind: 'notScheduled'; done: boolean }
  | { kind: 'notStarted' };

export function statusOn(
  habit: Pick<Habit, 'schedule' | 'startDate'>,
  done: ReadonlySet<LocalDate>,
  date: LocalDate,
  weekStart: Weekday,
): TodayStatus {
  if (date < habit.startDate) return { kind: 'notStarted' };
  const doneToday = done.has(date);
  if (habit.schedule.kind === 'timesPerWeek') {
    return { kind: 'weekly', done: doneToday, progress: weekProgress(habit, done, date, weekStart) };
  }
  return isScheduledOn(habit.schedule, date)
    ? { kind: 'due', done: doneToday }
    : { kind: 'notScheduled', done: doneToday };
}

/** Next scheduled day on or after `from`; null when the schedule has no days. */
export function nextScheduledDate(schedule: Schedule, from: LocalDate): LocalDate | null {
  for (let i = 0; i < 7; i++) {
    const d = addDays(from, i);
    if (isScheduledOn(schedule, d)) return d;
  }
  return null;
}
