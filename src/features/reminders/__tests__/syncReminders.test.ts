import { parseLocalTime } from '@/domain/date/timezone';
import type { Habit } from '@/domain/habit';

import { makeHabit } from '../../../domain/__tests__/fixtures';
import { createFakeScheduler } from '../fakeScheduler';
import { syncReminders } from '../syncReminders';

const withReminder = (id: string, time: string, extra: Partial<Habit> = {}) =>
  makeHabit({ id, name: id, icon: '', reminder: { time: parseLocalTime(time), enabled: true }, ...extra });

const body = (h: Habit) => `Time for ${h.name}`;

describe('syncReminders', () => {
  it('schedules reminders for active habits', async () => {
    const scheduler = createFakeScheduler();
    const result = await syncReminders(scheduler, [withReminder('a', '08:00'), makeHabit({ id: 'b' })], {
      enabled: true,
      body,
    });
    expect(result).toEqual({ scheduled: 1, cancelled: 0, blocked: false });
    expect(scheduler.scheduled.get('habit-a-daily')?.body).toBe('Time for a');
  });

  it('is a no-op when nothing changed', async () => {
    const scheduler = createFakeScheduler();
    const habits = [withReminder('a', '08:00')];
    await syncReminders(scheduler, habits, { enabled: true, body });
    scheduler.calls.length = 0;
    expect(await syncReminders(scheduler, habits, { enabled: true, body })).toEqual({
      scheduled: 0,
      cancelled: 0,
      blocked: false,
    });
    expect(scheduler.calls).toEqual([]);
  });

  it('reschedules when the time changes and cancels archived habits', async () => {
    const scheduler = createFakeScheduler();
    await syncReminders(scheduler, [withReminder('a', '08:00'), withReminder('b', '09:00')], { enabled: true, body });
    scheduler.calls.length = 0;
    await syncReminders(scheduler, [withReminder('a', '08:30'), withReminder('b', '09:00', { archivedAt: 1 })], {
      enabled: true,
      body,
    });
    expect(scheduler.calls.sort()).toEqual(['cancel:habit-a-daily', 'cancel:habit-b-daily', 'schedule:habit-a-daily']);
    expect(scheduler.scheduled.get('habit-a-daily')?.plan.trigger).toEqual({ kind: 'daily', hour: 8, minute: 30 });
  });

  it('switching a schedule to weekdays replaces the daily reminder with weekly ones', async () => {
    const scheduler = createFakeScheduler();
    await syncReminders(scheduler, [withReminder('a', '08:00')], { enabled: true, body });
    await syncReminders(scheduler, [withReminder('a', '08:00', { schedule: { kind: 'weekdays', days: [2, 4] } })], {
      enabled: true,
      body,
    });
    expect([...scheduler.scheduled.keys()].sort()).toEqual(['habit-a-w2', 'habit-a-w4']);
  });

  it('cancels everything when reminders are globally disabled', async () => {
    const scheduler = createFakeScheduler();
    await syncReminders(scheduler, [withReminder('a', '08:00')], { enabled: true, body });
    expect(await syncReminders(scheduler, [withReminder('a', '08:00')], { enabled: false, body })).toMatchObject({
      cancelled: 1,
    });
    expect(scheduler.scheduled.size).toBe(0);
  });

  it('reports blocked when permission is missing and schedules nothing', async () => {
    const scheduler = createFakeScheduler('denied');
    expect(await syncReminders(scheduler, [withReminder('a', '08:00')], { enabled: true, body })).toEqual({
      scheduled: 0,
      cancelled: 0,
      blocked: true,
    });
  });

  it('does nothing on unsupported platforms', async () => {
    const scheduler = createFakeScheduler('granted', false);
    await syncReminders(scheduler, [withReminder('a', '08:00')], { enabled: true, body });
    expect(scheduler.calls).toEqual([]);
  });
});

describe('syncReminders body changes', () => {
  it('reschedules when the notification text changes (e.g. language switch)', async () => {
    const scheduler = createFakeScheduler();
    const habits = [withReminder('a', '08:00')];
    await syncReminders(scheduler, habits, { enabled: true, body: () => 'Hello' });
    const result = await syncReminders(scheduler, habits, { enabled: true, body: () => 'Ahoj' });
    expect(result).toMatchObject({ scheduled: 1, cancelled: 1 });
    expect(scheduler.scheduled.get('habit-a-daily')?.body).toBe('Ahoj');
  });
});
