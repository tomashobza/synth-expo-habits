import type { LocalDate } from './date/localDate';
import type { Habit } from './habit';

export type CheckInRejection = 'future' | 'beforeStart' | 'archived';

/** Why a check-in for `date` is not allowed, or null when it is. */
export function checkInRejection(
  habit: Pick<Habit, 'startDate' | 'archivedAt'>,
  date: LocalDate,
  today: LocalDate,
): CheckInRejection | null {
  if (habit.archivedAt !== null) return 'archived';
  if (date > today) return 'future';
  if (date < habit.startDate) return 'beforeStart';
  return null;
}

/** Groups check-in dates by habit id for O(1) lookups in streak and stats code. */
export function groupCheckIns(checkIns: readonly { habitId: string; date: LocalDate }[]): Map<string, Set<LocalDate>> {
  const byHabit = new Map<string, Set<LocalDate>>();
  for (const c of checkIns) {
    let set = byHabit.get(c.habitId);
    if (!set) byHabit.set(c.habitId, (set = new Set()));
    set.add(c.date);
  }
  return byHabit;
}
