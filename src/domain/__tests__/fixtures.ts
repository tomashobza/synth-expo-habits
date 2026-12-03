import { parseLocalDate, type LocalDate } from '../date/localDate';
import type { Habit } from '../habit';

export const d = (s: string): LocalDate => parseLocalDate(s);

export const dates = (...values: string[]): Set<LocalDate> => new Set(values.map(d));

export function makeHabit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'h1',
    name: 'Read',
    description: '',
    color: 'blue',
    icon: '📚',
    schedule: { kind: 'daily' },
    reminder: null,
    startDate: d('2026-01-01'),
    archivedAt: null,
    sortOrder: 0,
    createdAt: 1_767_225_600_000,
    updatedAt: 1_767_225_600_000,
    ...overrides,
  };
}
