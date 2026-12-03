import { addDays, startOfWeek, type LocalDate, type Weekday } from './date/localDate';
import type { Habit } from './habit';
import { isScheduledOn, weekProgress } from './schedule';

export interface StreakSummary {
  current: number;
  longest: number;
  unit: 'days' | 'weeks';
}

type StreakHabit = Pick<Habit, 'schedule' | 'startDate'>;

/**
 * Streaks for a habit as of `today`.
 *
 * Today (or the current week) never breaks a streak while it is still in
 * progress: an unfinished today is skipped, a finished one extends the streak.
 * Check-ins on unscheduled days neither extend nor break day-based streaks.
 */
export function computeStreaks(
  habit: StreakHabit,
  done: ReadonlySet<LocalDate>,
  today: LocalDate,
  weekStart: Weekday,
): StreakSummary {
  return habit.schedule.kind === 'timesPerWeek'
    ? weeklyStreaks(habit, done, today, weekStart)
    : dailyStreaks(habit, done, today);
}

function dailyStreaks(habit: StreakHabit, done: ReadonlySet<LocalDate>, today: LocalDate): StreakSummary {
  if (today < habit.startDate) return { current: 0, longest: 0, unit: 'days' };

  let longest = 0;
  let run = 0;
  for (let d = habit.startDate; d <= today; d = addDays(d, 1)) {
    if (!isScheduledOn(habit.schedule, d)) continue;
    if (done.has(d)) {
      run++;
      longest = Math.max(longest, run);
    } else if (d !== today) {
      run = 0;
    }
  }
  // `run` is already the current streak: an unfinished today was skipped, not reset
  return { current: run, longest, unit: 'days' };
}

function weeklyStreaks(
  habit: StreakHabit,
  done: ReadonlySet<LocalDate>,
  today: LocalDate,
  weekStart: Weekday,
): StreakSummary {
  if (today < habit.startDate) return { current: 0, longest: 0, unit: 'weeks' };

  const currentWeek = startOfWeek(today, weekStart);
  let longest = 0;
  let run = 0;
  for (let ws = startOfWeek(habit.startDate, weekStart); ws <= currentWeek; ws = addDays(ws, 7)) {
    const p = weekProgress(habit, done, ws, weekStart);
    const met = p.target > 0 && p.done >= p.target;
    if (met) {
      run++;
      longest = Math.max(longest, run);
    } else if (ws !== currentWeek) {
      run = 0;
    }
  }
  return { current: run, longest, unit: 'weeks' };
}

/** Total completions ever, counting each day once. */
export function totalCompletions(habit: StreakHabit, done: ReadonlySet<LocalDate>, today: LocalDate): number {
  let n = 0;
  for (const d of done) if (d >= habit.startDate && d <= today) n++;
  return n;
}
