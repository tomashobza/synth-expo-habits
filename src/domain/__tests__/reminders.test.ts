import { parseLocalTime } from '../date/timezone';
import { diffReminders, nextReminderAt, planReminders, reminderTitle, toExpoWeekday } from '../reminders';
import { makeHabit } from './fixtures';

const reminder = (time: string, enabled = true) => ({ time: parseLocalTime(time), enabled });

describe('planReminders', () => {
  it('plans nothing without an enabled reminder or for archived habits', () => {
    expect(planReminders(makeHabit())).toEqual([]);
    expect(planReminders(makeHabit({ reminder: reminder('08:00', false) }))).toEqual([]);
    expect(planReminders(makeHabit({ reminder: reminder('08:00'), archivedAt: 5 }))).toEqual([]);
  });

  it('plans one daily trigger for daily and weekly-quota habits', () => {
    const daily = planReminders(makeHabit({ reminder: reminder('07:05') }));
    expect(daily).toEqual([
      {
        id: 'habit-h1-daily',
        habitId: 'h1',
        title: '📚 Read',
        trigger: { kind: 'daily', hour: 7, minute: 5 },
        signature: '📚 Read|daily|daily|7:5',
      },
    ]);
    const quota = planReminders(
      makeHabit({ schedule: { kind: 'timesPerWeek', times: 3 }, reminder: reminder('20:00') }),
    );
    expect(quota.map((p) => p.trigger)).toEqual([{ kind: 'daily', hour: 20, minute: 0 }]);
  });

  it('plans one weekly trigger per weekday', () => {
    const plans = planReminders(
      makeHabit({ schedule: { kind: 'weekdays', days: [1, 7] }, reminder: reminder('18:30') }),
    );
    expect(plans.map((p) => [p.id, p.trigger])).toEqual([
      ['habit-h1-w1', { kind: 'weekly', weekday: 1, hour: 18, minute: 30 }],
      ['habit-h1-w7', { kind: 'weekly', weekday: 7, hour: 18, minute: 30 }],
    ]);
  });

  it('titles without an icon', () => {
    expect(reminderTitle({ name: 'Walk', icon: '' })).toBe('Walk');
  });
});

describe('toExpoWeekday', () => {
  it('maps ISO weekdays to Sunday-first numbering', () => {
    expect(toExpoWeekday(1)).toBe(2);
    expect(toExpoWeekday(6)).toBe(7);
    expect(toExpoWeekday(7)).toBe(1);
  });
});

describe('diffReminders', () => {
  const [a] = planReminders(makeHabit({ id: 'a', reminder: reminder('08:00') }));
  const [b] = planReminders(makeHabit({ id: 'b', reminder: reminder('09:00') }));

  it('schedules new and cancels removed reminders', () => {
    expect(diffReminders([a!], [{ id: 'habit-old-daily', signature: 'x' }])).toEqual({
      cancel: ['habit-old-daily'],
      schedule: [a],
    });
  });

  it('leaves unchanged reminders alone', () => {
    expect(diffReminders([a!, b!], [{ id: a!.id, signature: a!.signature }])).toEqual({ cancel: [], schedule: [b] });
  });

  it('replaces reminders whose signature changed or is unknown', () => {
    expect(diffReminders([a!], [{ id: a!.id, signature: null }])).toEqual({ cancel: [a!.id], schedule: [a] });
  });
});

describe('nextReminderAt', () => {
  const tz = 'Europe/Prague';

  it('returns later today when the time has not passed', () => {
    const now = Date.UTC(2026, 0, 5, 6, 0); // 07:00 Prague
    const habit = makeHabit({ reminder: reminder('08:00') });
    expect(nextReminderAt(habit, now, tz)).toBe(Date.UTC(2026, 0, 5, 7, 0));
  });

  it('moves to the next scheduled day', () => {
    const now = Date.UTC(2026, 0, 5, 8, 0); // Mon 09:00 Prague
    const habit = makeHabit({ schedule: { kind: 'weekdays', days: [3] }, reminder: reminder('08:00') });
    expect(nextReminderAt(habit, now, tz)).toBe(Date.UTC(2026, 0, 7, 7, 0));
  });

  it('keeps wall-clock time across DST', () => {
    const now = Date.UTC(2026, 2, 28, 12, 0); // Sat before spring-forward
    const habit = makeHabit({ reminder: reminder('08:00') });
    expect(nextReminderAt(habit, now, tz)).toBe(Date.UTC(2026, 2, 29, 6, 0));
  });

  it('is null when disabled', () => {
    expect(nextReminderAt(makeHabit({ reminder: reminder('08:00', false) }), 0, tz)).toBeNull();
  });
});
