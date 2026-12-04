import { isValidLocalDate, WEEKDAYS, type LocalDate, type Weekday } from './date/localDate';
import { isValidLocalTime, type LocalTime } from './date/timezone';

export type Schedule =
  { kind: 'daily' } | { kind: 'weekdays'; days: Weekday[] } | { kind: 'timesPerWeek'; times: number };

export const HABIT_COLORS = ['blue', 'green', 'orange', 'purple', 'red', 'teal', 'pink', 'yellow'] as const;
export type HabitColor = (typeof HABIT_COLORS)[number];

export interface Reminder {
  time: LocalTime;
  enabled: boolean;
}

export interface Habit {
  id: string;
  name: string;
  description: string;
  color: HabitColor;
  icon: string;
  schedule: Schedule;
  reminder: Reminder | null;
  /** First calendar day the habit counts towards stats. */
  startDate: LocalDate;
  /** Epoch ms; archived habits are hidden from Today and excluded from reminders. */
  archivedAt: number | null;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface CheckIn {
  habitId: string;
  date: LocalDate;
  createdAt: number;
}

export interface HabitDraft {
  name: string;
  description: string;
  color: HabitColor;
  icon: string;
  schedule: Schedule;
  reminder: Reminder | null;
  startDate: LocalDate;
}

export const NAME_MAX_LENGTH = 60;
export const DESCRIPTION_MAX_LENGTH = 280;

export type HabitValidationError =
  | 'nameRequired'
  | 'nameTooLong'
  | 'descriptionTooLong'
  | 'weekdaysRequired'
  | 'timesPerWeekRange'
  | 'invalidReminderTime'
  | 'invalidStartDate'
  | 'invalidColor';

export type HabitField = 'name' | 'description' | 'schedule' | 'reminder' | 'startDate' | 'color';

export type ValidationResult =
  { ok: true; value: HabitDraft } | { ok: false; errors: Partial<Record<HabitField, HabitValidationError>> };

export function normalizeSchedule(schedule: Schedule): Schedule {
  switch (schedule.kind) {
    case 'daily':
      return { kind: 'daily' };
    case 'weekdays': {
      const days = WEEKDAYS.filter((d) => schedule.days.includes(d));
      // note: all seven weekdays is the same habit as daily; store it that way so streak/rate logic has one path
      return days.length === 7 ? { kind: 'daily' } : { kind: 'weekdays', days };
    }
    case 'timesPerWeek':
      return schedule.times === 7 ? { kind: 'daily' } : { kind: 'timesPerWeek', times: schedule.times };
  }
}

export function validateHabitDraft(draft: HabitDraft): ValidationResult {
  const errors: Partial<Record<HabitField, HabitValidationError>> = {};
  const name = draft.name.trim();
  const description = draft.description.trim();

  if (name.length === 0) errors.name = 'nameRequired';
  else if (name.length > NAME_MAX_LENGTH) errors.name = 'nameTooLong';
  if (description.length > DESCRIPTION_MAX_LENGTH) errors.description = 'descriptionTooLong';
  if (!HABIT_COLORS.includes(draft.color)) errors.color = 'invalidColor';

  const s = draft.schedule;
  if (s.kind === 'weekdays' && s.days.filter((d) => WEEKDAYS.includes(d)).length === 0) {
    errors.schedule = 'weekdaysRequired';
  }
  if (s.kind === 'timesPerWeek' && (!Number.isInteger(s.times) || s.times < 1 || s.times > 7)) {
    errors.schedule = 'timesPerWeekRange';
  }
  if (draft.reminder && !isValidLocalTime(draft.reminder.time)) errors.reminder = 'invalidReminderTime';
  if (!isValidLocalDate(draft.startDate)) errors.startDate = 'invalidStartDate';

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: { ...draft, name, description, schedule: normalizeSchedule(draft.schedule) },
  };
}

export function isArchived(habit: Pick<Habit, 'archivedAt'>): boolean {
  return habit.archivedAt !== null;
}

export function sortHabits<T extends Pick<Habit, 'sortOrder' | 'createdAt'>>(habits: readonly T[]): T[] {
  return [...habits].sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt);
}

/** Moves the habit at `from` to `to` and renumbers sortOrder densely. */
export function reorder<T extends { id: string; sortOrder: number }>(
  habits: readonly T[],
  from: number,
  to: number,
): T[] {
  if (from < 0 || from >= habits.length || to < 0 || to >= habits.length) return [...habits];
  const list = [...habits];
  const [moved] = list.splice(from, 1);
  list.splice(to, 0, moved!);
  return list.map((h, i) => ({ ...h, sortOrder: i }));
}

// bench: 1796406406373
