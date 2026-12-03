import type { LocalDate, Weekday } from '@/domain/date/localDate';
import type { LocalTime } from '@/domain/date/timezone';
import {
  validateHabitDraft,
  type Habit,
  type HabitColor,
  type HabitDraft,
  type Schedule,
  type ValidationResult,
} from '@/domain/habit';

export type ScheduleKind = Schedule['kind'];

/** Raw form input; text fields stay strings until validation. */
export interface HabitFormValues {
  name: string;
  description: string;
  icon: string;
  color: HabitColor;
  scheduleKind: ScheduleKind;
  days: Weekday[];
  times: number;
  startDate: string;
  reminderEnabled: boolean;
  reminderTime: string;
}

export const DEFAULT_REMINDER_TIME = '09:00';

export function initialFormValues(habit: Habit | null, today: LocalDate): HabitFormValues {
  if (!habit) {
    return {
      name: '',
      description: '',
      icon: '',
      color: 'blue',
      scheduleKind: 'daily',
      days: [1, 2, 3, 4, 5],
      times: 3,
      startDate: today,
      reminderEnabled: false,
      reminderTime: DEFAULT_REMINDER_TIME,
    };
  }
  const s = habit.schedule;
  return {
    name: habit.name,
    description: habit.description,
    icon: habit.icon,
    color: habit.color,
    scheduleKind: s.kind,
    // keep the other schedule inputs at sensible values so switching kinds is not jarring
    days: s.kind === 'weekdays' ? s.days : [1, 2, 3, 4, 5],
    times: s.kind === 'timesPerWeek' ? s.times : 3,
    startDate: habit.startDate,
    reminderEnabled: habit.reminder?.enabled ?? false,
    reminderTime: habit.reminder?.time ?? DEFAULT_REMINDER_TIME,
  };
}

function scheduleOf(values: HabitFormValues): Schedule {
  switch (values.scheduleKind) {
    case 'daily':
      return { kind: 'daily' };
    case 'weekdays':
      return { kind: 'weekdays', days: values.days };
    case 'timesPerWeek':
      return { kind: 'timesPerWeek', times: values.times };
  }
}

export function formToDraft(values: HabitFormValues): HabitDraft {
  return {
    name: values.name,
    description: values.description,
    icon: values.icon,
    color: values.color,
    schedule: scheduleOf(values),
    // a disabled reminder keeps its time so re-enabling restores it; validation still checks the format
    reminder: { time: values.reminderTime.trim() as LocalTime, enabled: values.reminderEnabled },
    startDate: values.startDate.trim() as LocalDate,
  };
}

export function validateForm(values: HabitFormValues): ValidationResult {
  const draft = formToDraft(values);
  // an unused, malformed reminder time should not block saving
  if (!values.reminderEnabled && !/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.reminder!.time)) draft.reminder = null;
  return validateHabitDraft(draft);
}
