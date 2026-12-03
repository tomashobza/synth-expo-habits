import type { Habit } from '@/domain/habit';
import { diffReminders, planReminders } from '@/domain/reminders';

import type { ReminderScheduler } from './scheduler';

export interface SyncResult {
  scheduled: number;
  cancelled: number;
  /** Set when reminders exist but the OS has not granted permission. */
  blocked: boolean;
}

/**
 * Makes the OS notification schedule match the habits. Safe to call after any
 * change; it only touches reminders whose content differs.
 */
export async function syncReminders(
  scheduler: ReminderScheduler,
  habits: readonly Habit[],
  options: { enabled: boolean; body: (habit: Habit) => string },
): Promise<SyncResult> {
  if (!scheduler.supported) return { scheduled: 0, cancelled: 0, blocked: false };

  // the body is part of the signature so a language change reschedules the text
  const desired = options.enabled
    ? habits.flatMap((h) => {
        const body = options.body(h);
        return planReminders(h).map((p) => ({ ...p, body, signature: `${p.signature}|${body}` }));
      })
    : [];
  const permission = desired.length > 0 ? await scheduler.getPermission() : 'granted';
  const allowed = permission === 'granted' ? desired : [];
  const { cancel, schedule } = diffReminders(allowed, await scheduler.listScheduled());

  for (const id of cancel) await scheduler.cancel(id);
  for (const { body, ...plan } of schedule) await scheduler.schedule(plan, body);

  return { scheduled: schedule.length, cancelled: cancel.length, blocked: allowed.length < desired.length };
}
