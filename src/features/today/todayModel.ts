import type { LocalDate, Weekday } from '@/domain/date/localDate';
import { sortHabits, type Habit } from '@/domain/habit';
import { statusOn, type WeekProgress } from '@/domain/schedule';
import { computeStreaks, type StreakSummary } from '@/domain/streaks';

export interface TodayRow {
  habit: Habit;
  done: boolean;
  streak: StreakSummary;
  progress: WeekProgress | null;
}

export interface TodayModel {
  due: TodayRow[];
  other: TodayRow[];
  doneCount: number;
  dueCount: number;
}

/**
 * Splits active habits into what needs doing today and the rest. A weekly-quota
 * habit stays in "due" until its quota is met, then moves to "other" unless it
 * was also done today.
 */
export function buildTodayModel(
  habits: readonly Habit[],
  doneSets: ReadonlyMap<string, ReadonlySet<LocalDate>>,
  today: LocalDate,
  weekStart: Weekday,
): TodayModel {
  const due: TodayRow[] = [];
  const other: TodayRow[] = [];
  const empty = new Set<LocalDate>();
  for (const habit of sortHabits(habits)) {
    if (habit.archivedAt !== null) continue;
    const done = doneSets.get(habit.id) ?? empty;
    const status = statusOn(habit, done, today, weekStart);
    if (status.kind === 'notStarted') continue;
    const row: TodayRow = {
      habit,
      done: status.done,
      streak: computeStreaks(habit, done, today, weekStart),
      progress: status.kind === 'weekly' ? status.progress : null,
    };
    const isDue =
      status.kind === 'due' ||
      (status.kind === 'weekly' && (status.done || status.progress.done < status.progress.target));
    (isDue ? due : other).push(row);
  }
  return { due, other, doneCount: due.filter((r) => r.done).length, dueCount: due.length };
}
