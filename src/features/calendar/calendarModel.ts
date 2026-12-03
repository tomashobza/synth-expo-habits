import { addDays, type LocalDate, type Weekday } from '@/domain/date/localDate';
import { localDateOf } from '@/domain/date/timezone';
import type { CheckIn, Habit } from '@/domain/habit';
import { buildHeatmap, dailyTotals, type Heatmap, type HeatHabit } from '@/domain/heatmap';

export const HEATMAP_WEEKS = 26;

/** Heatmap over all habits, or one habit when `habitId` is set. Archived habits count up to their archive day. */
export function buildCalendarHeatmap(
  habits: readonly Habit[],
  checkIns: readonly CheckIn[],
  habitId: string | null,
  today: LocalDate,
  weekStart: Weekday,
  timeZone: string,
): Heatmap {
  const selected = habitId ? habits.filter((h) => h.id === habitId) : habits;
  const heatHabits: HeatHabit[] = selected.map((h) => ({
    ...h,
    endDate: h.archivedAt !== null ? localDateOf(h.archivedAt, timeZone) : null,
  }));
  const start = addDays(today, -7 * HEATMAP_WEEKS);
  return buildHeatmap(dailyTotals(heatHabits, checkIns, start, today), today, HEATMAP_WEEKS, weekStart);
}
