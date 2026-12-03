import {
  addDays,
  daysInMonth,
  fromParts,
  startOfWeek,
  toParts,
  weekdayOf,
  type LocalDate,
  type Weekday,
} from './date/localDate';
import type { CheckIn, Habit } from './habit';
import { isScheduledOn } from './schedule';

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatCell {
  date: LocalDate;
  completed: number;
  due: number;
  level: HeatLevel;
  /** False for padding cells after `end` (future days in the last column). */
  inRange: boolean;
}

export interface Heatmap {
  /** Columns are weeks, oldest first; each has exactly 7 cells in week order. */
  weeks: HeatCell[][];
  /** Index of the first week of each month, for column labels. */
  monthStarts: { weekIndex: number; month: number; year: number }[];
  maxCompleted: number;
}

export function heatLevel(completed: number, due: number): HeatLevel {
  if (completed <= 0) return 0;
  if (due <= 0) return 4;
  const ratio = Math.min(1, completed / due);
  return Math.max(1, Math.ceil(ratio * 4)) as HeatLevel;
}

/** `endDate` is the last tracked day of an archived habit. */
export type HeatHabit = Pick<Habit, 'id' | 'schedule' | 'startDate'> & { endDate?: LocalDate | null };

/** Counts completed and due habits per day over all given habits. */
export function dailyTotals(
  habits: readonly HeatHabit[],
  checkIns: readonly CheckIn[],
  start: LocalDate,
  end: LocalDate,
): Map<LocalDate, { completed: number; due: number }> {
  const totals = new Map<LocalDate, { completed: number; due: number }>();
  const known = new Set(habits.map((h) => h.id));
  for (let d = start; d <= end; d = addDays(d, 1)) {
    let due = 0;
    for (const h of habits) {
      if (d < h.startDate) continue;
      if (h.endDate && d > h.endDate) continue;
      if (isScheduledOn(h.schedule, d)) due++;
    }
    totals.set(d, { completed: 0, due });
  }
  for (const c of checkIns) {
    if (!known.has(c.habitId)) continue;
    const t = totals.get(c.date);
    if (t) t.completed++;
  }
  return totals;
}

export function buildHeatmap(
  totals: ReadonlyMap<LocalDate, { completed: number; due: number }>,
  end: LocalDate,
  weekCount: number,
  weekStart: Weekday,
): Heatmap {
  const lastWeek = startOfWeek(end, weekStart);
  const firstWeek = addDays(lastWeek, -7 * (weekCount - 1));
  const weeks: HeatCell[][] = [];
  const monthStarts: Heatmap['monthStarts'] = [];
  let maxCompleted = 0;

  for (let w = 0; w < weekCount; w++) {
    const ws = addDays(firstWeek, w * 7);
    const column: HeatCell[] = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(ws, i);
      const inRange = date <= end;
      const t = inRange ? totals.get(date) : undefined;
      const completed = t?.completed ?? 0;
      const due = t?.due ?? 0;
      maxCompleted = Math.max(maxCompleted, completed);
      column.push({ date, completed, due, level: heatLevel(completed, due), inRange });
    }
    const monthCell = column.find((c) => toParts(c.date).day === 1);
    if (w === 0 || monthCell) {
      const { month, year } = toParts(monthCell?.date ?? column[0]!.date);
      monthStarts.push({ weekIndex: w, month, year });
    }
    weeks.push(column);
  }
  return { weeks, monthStarts, maxCompleted };
}

export interface MonthGrid {
  year: number;
  month: number;
  /** Rows of 7; null entries pad days outside the month. */
  rows: (LocalDate | null)[][];
}

export function monthGrid(year: number, month: number, weekStart: Weekday): MonthGrid {
  const first = fromParts({ year, month, day: 1 });
  const lead = (weekdayOf(first) - weekStart + 7) % 7;
  const cells: (LocalDate | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= daysInMonth(year, month); day++) cells.push(fromParts({ year, month, day }));
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (LocalDate | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return { year, month, rows };
}

/** Weekdays in display order for a given week start. */
export function orderedWeekdays(weekStart: Weekday): Weekday[] {
  return Array.from({ length: 7 }, (_, i) => (((weekStart - 1 + i) % 7) + 1) as Weekday);
}
