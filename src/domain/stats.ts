import {
  addDays,
  diffDays,
  maxDate,
  minDate,
  startOfWeek,
  WEEKDAYS,
  weekdayOf,
  type LocalDate,
  type Weekday,
} from './date/localDate';
import type { Habit } from './habit';
import { isScheduledOn, proratedWeeklyTarget } from './schedule';

type StatsHabit = Pick<Habit, 'schedule' | 'startDate'>;

export interface CompletionRate {
  completed: number;
  expected: number;
  /** 0..1, or null when nothing was expected in the window. */
  rate: number | null;
}

const rateOf = (completed: number, expected: number): CompletionRate => ({
  completed,
  expected,
  rate: expected === 0 ? null : Math.min(1, completed / expected),
});

/**
 * Share of expected completions achieved in `[start, end]`, where `end` is
 * usually today. The window is clipped to the habit's start date.
 *
 * Unfinished periods do not count against the user: an unchecked today is left
 * out, and so is the in-progress week of an "N per week" habit until it is met.
 */
export function completionRate(
  habit: StatsHabit,
  done: ReadonlySet<LocalDate>,
  start: LocalDate,
  end: LocalDate,
  today: LocalDate,
  weekStart: Weekday,
): CompletionRate {
  const from = maxDate(start, habit.startDate);
  const to = minDate(end, today);
  if (from > to) return rateOf(0, 0);

  if (habit.schedule.kind !== 'timesPerWeek') {
    let completed = 0;
    let expected = 0;
    for (let d = from; d <= to; d = addDays(d, 1)) {
      if (!isScheduledOn(habit.schedule, d)) continue;
      const isDone = done.has(d);
      if (d === today && !isDone) continue;
      expected++;
      if (isDone) completed++;
    }
    return rateOf(completed, expected);
  }

  const times = habit.schedule.times;
  const currentWeek = startOfWeek(today, weekStart);
  let completed = 0;
  let expected = 0;
  for (let ws = startOfWeek(from, weekStart); ws <= to; ws = addDays(ws, 7)) {
    const segStart = maxDate(ws, from);
    const segEnd = minDate(addDays(ws, 6), to);
    // note: a week clipped by `end` (not today) is prorated by its visible days
    const fullEnd = ws === currentWeek ? addDays(ws, 6) : segEnd;
    const target = proratedWeeklyTarget(times, diffDays(segStart, fullEnd) + 1);
    let count = 0;
    for (let d = segStart; d <= segEnd; d = addDays(d, 1)) if (done.has(d)) count++;
    if (ws === currentWeek && count < target) continue;
    expected += target;
    completed += Math.min(count, target);
  }
  return rateOf(completed, expected);
}

export interface WeekdayBreakdown {
  weekday: Weekday;
  completed: number;
  expected: number;
}

/** Completions per weekday in the window, for spotting weak days. */
export function weekdayBreakdown(
  habit: StatsHabit,
  done: ReadonlySet<LocalDate>,
  start: LocalDate,
  end: LocalDate,
  today: LocalDate,
): WeekdayBreakdown[] {
  const rows = new Map<Weekday, WeekdayBreakdown>(WEEKDAYS.map((w) => [w, { weekday: w, completed: 0, expected: 0 }]));
  const from = maxDate(start, habit.startDate);
  const to = minDate(end, today);
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const isDone = done.has(d);
    const row = rows.get(weekdayOf(d))!;
    if (isDone) row.completed++;
    if (d === today && !isDone) continue;
    if (habit.schedule.kind === 'timesPerWeek' || isScheduledOn(habit.schedule, d)) row.expected++;
  }
  return [...rows.values()];
}

export interface OverviewStats {
  activeHabits: number;
  completedToday: number;
  dueToday: number;
  bestCurrentStreak: number;
  last30: CompletionRate;
}

export function combineRates(rates: readonly CompletionRate[]): CompletionRate {
  const completed = rates.reduce((s, r) => s + r.completed, 0);
  const expected = rates.reduce((s, r) => s + r.expected, 0);
  return rateOf(completed, expected);
}

/** Last `n` days ending at `today`, inclusive. */
export function trailingWindow(today: LocalDate, days: number): { start: LocalDate; end: LocalDate } {
  return { start: addDays(today, -(days - 1)), end: today };
}
