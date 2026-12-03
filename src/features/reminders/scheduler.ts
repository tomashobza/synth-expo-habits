import type { ReminderPlan, ScheduledReminder } from '@/domain/reminders';

export type PermissionState = 'granted' | 'denied' | 'undetermined';

/** Local notification backend. The app uses expo-notifications; tests use the in-memory fake. */
export interface ReminderScheduler {
  readonly supported: boolean;
  getPermission(): Promise<PermissionState>;
  requestPermission(): Promise<PermissionState>;
  /** Reminders previously scheduled by this app (ids with the `habit-` prefix). */
  listScheduled(): Promise<ScheduledReminder[]>;
  schedule(plan: ReminderPlan, body: string): Promise<void>;
  cancel(id: string): Promise<void>;
}

export const REMINDER_ID_PREFIX = 'habit-';
export const REMINDER_CHANNEL_ID = 'habit-reminders';
