import { addDays, type LocalDate, type Weekday } from './date/localDate';
import { timeToMinutes, zonedParts, zonedToInstant, type LocalTime } from './date/timezone';
import type { Habit } from './habit';
import { isScheduledOn } from './schedule';

export type ReminderTrigger =
  { kind: 'daily'; hour: number; minute: number } | { kind: 'weekly'; weekday: Weekday; hour: number; minute: number };

export interface ReminderPlan {
  /** Stable notification identifier, so rescheduling replaces rather than duplicates. */
  id: string;
  habitId: string;
  title: string;
  trigger: ReminderTrigger;
  /** Changes whenever anything user-visible about the notification changes. */
  signature: string;
}

type ReminderHabit = Pick<Habit, 'id' | 'name' | 'icon' | 'schedule' | 'reminder' | 'archivedAt'>;

export function reminderTitle(habit: Pick<Habit, 'name' | 'icon'>): string {
  return habit.icon ? `${habit.icon} ${habit.name}` : habit.name;
}

export function planReminders(habit: ReminderHabit): ReminderPlan[] {
  if (!habit.reminder?.enabled || habit.archivedAt !== null) return [];
  const minutes = timeToMinutes(habit.reminder.time);
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const title = reminderTitle(habit);

  const triggers: ReminderTrigger[] =
    habit.schedule.kind === 'weekdays'
      ? habit.schedule.days.map((weekday) => ({ kind: 'weekly', weekday, hour, minute }))
      : // note: "N per week" habits can be done any day, so they get a daily nudge
        [{ kind: 'daily', hour, minute }];

  return triggers.map((trigger) => {
    const slot = trigger.kind === 'daily' ? 'daily' : `w${trigger.weekday}`;
    return {
      id: `habit-${habit.id}-${slot}`,
      habitId: habit.id,
      title,
      trigger,
      signature: `${title}|${trigger.kind}|${slot}|${hour}:${minute}`,
    };
  });
}

/** expo-notifications numbers weekdays 1 = Sunday … 7 = Saturday. */
export function toExpoWeekday(weekday: Weekday): number {
  return (weekday % 7) + 1;
}

export interface ScheduledReminder {
  id: string;
  signature: string | null;
}

export interface ReminderDiff<P extends ReminderPlan = ReminderPlan> {
  cancel: string[];
  schedule: P[];
}

/** Minimal set of cancellations and schedules that turns `existing` into `desired`. */
export function diffReminders<P extends ReminderPlan>(
  desired: readonly P[],
  existing: readonly ScheduledReminder[],
): ReminderDiff<P> {
  const wanted = new Map(desired.map((p) => [p.id, p]));
  const have = new Map(existing.map((e) => [e.id, e]));
  const cancel: string[] = [];
  const schedule: P[] = [];
  for (const e of existing) {
    const want = wanted.get(e.id);
    if (!want || want.signature !== e.signature) cancel.push(e.id);
  }
  for (const p of desired) {
    const h = have.get(p.id);
    if (!h || h.signature !== p.signature) schedule.push(p);
  }
  return { cancel, schedule };
}

/** The next moment the habit's reminder fires at or after `now`, honouring DST in `timeZone`. */
export function nextReminderAt(
  habit: Pick<Habit, 'schedule' | 'reminder' | 'archivedAt'>,
  now: number,
  timeZone: string,
): number | null {
  if (!habit.reminder?.enabled || habit.archivedAt !== null) return null;
  const time: LocalTime = habit.reminder.time;
  const today: LocalDate = zonedParts(now, timeZone).date;
  for (let i = 0; i < 8; i++) {
    const date = addDays(today, i);
    if (!isScheduledOn(habit.schedule, date)) continue;
    const at = zonedToInstant(date, time, timeZone);
    if (at >= now) return at;
  }
  return null;
}
