import { groupCheckIns } from '@/domain/checkins';

import { d, makeHabit } from '../../../domain/__tests__/fixtures';
import { buildTodayModel } from '../todayModel';

// Tuesday
const today = d('2026-03-10');

describe('buildTodayModel', () => {
  it('splits due and other habits and counts progress', () => {
    const habits = [
      makeHabit({ id: 'daily', sortOrder: 2 }),
      makeHabit({ id: 'mon', schedule: { kind: 'weekdays', days: [1] }, sortOrder: 1 }),
      makeHabit({ id: 'tue', schedule: { kind: 'weekdays', days: [2] }, sortOrder: 0 }),
    ];
    const done = groupCheckIns([{ habitId: 'tue', date: today }]);
    const model = buildTodayModel(habits, done, today, 1);
    expect(model.due.map((r) => r.habit.id)).toEqual(['tue', 'daily']);
    expect(model.other.map((r) => r.habit.id)).toEqual(['mon']);
    expect(model).toMatchObject({ doneCount: 1, dueCount: 2 });
  });

  it('keeps weekly habits due until the quota is met', () => {
    const weekly = makeHabit({ id: 'w', schedule: { kind: 'timesPerWeek', times: 2 } });
    const partial = buildTodayModel([weekly], groupCheckIns([{ habitId: 'w', date: d('2026-03-09') }]), today, 1);
    expect(partial.due[0]).toMatchObject({ done: false, progress: { done: 1, target: 2 } });

    const met = groupCheckIns([
      { habitId: 'w', date: d('2026-03-09') },
      { habitId: 'w', date: d('2026-03-08') },
    ]);
    // Monday-start week: only the 9th counts, so still due
    expect(buildTodayModel([weekly], met, today, 1).due).toHaveLength(1);
    // Sunday-start week contains both the 8th and 9th: quota met, nothing left today
    const sunday = buildTodayModel([weekly], met, today, 7);
    expect(sunday.due).toHaveLength(0);
    expect(sunday.other[0]).toMatchObject({ progress: { done: 2, target: 2 } });
  });

  it('keeps a weekly habit checked today in the due list even past the quota', () => {
    const weekly = makeHabit({ id: 'w', schedule: { kind: 'timesPerWeek', times: 1 } });
    const done = groupCheckIns([
      { habitId: 'w', date: d('2026-03-09') },
      { habitId: 'w', date: today },
    ]);
    expect(buildTodayModel([weekly], done, today, 1)).toMatchObject({ doneCount: 1, dueCount: 1 });
  });

  it('skips archived and not-yet-started habits', () => {
    const model = buildTodayModel(
      [makeHabit({ id: 'a', archivedAt: 1 }), makeHabit({ id: 'f', startDate: d('2026-03-11') })],
      new Map(),
      today,
      1,
    );
    expect(model).toEqual({ due: [], other: [], doneCount: 0, dueCount: 0 });
  });
});
