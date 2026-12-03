import { addDays, dateRange } from '../date/localDate';
import { computeStreaks, totalCompletions } from '../streaks';
import { d, dates, makeHabit } from './fixtures';

// 2026-01-05 is a Monday
const MON = d('2026-01-05');

describe('daily habits', () => {
  const habit = makeHabit({ startDate: d('2026-01-01') });

  it('is zero with no check-ins', () => {
    expect(computeStreaks(habit, new Set(), d('2026-01-10'), 1)).toEqual({ current: 0, longest: 0, unit: 'days' });
  });

  it('counts consecutive days ending today', () => {
    const done = dates('2026-01-08', '2026-01-09', '2026-01-10');
    expect(computeStreaks(habit, done, d('2026-01-10'), 1)).toMatchObject({ current: 3, longest: 3 });
  });

  it('does not break the streak when today is not done yet', () => {
    const done = dates('2026-01-08', '2026-01-09');
    expect(computeStreaks(habit, done, d('2026-01-10'), 1)).toMatchObject({ current: 2 });
  });

  it('breaks the streak after a missed day', () => {
    const done = dates('2026-01-02', '2026-01-03', '2026-01-04', '2026-01-06');
    expect(computeStreaks(habit, done, d('2026-01-07'), 1)).toEqual({ current: 1, longest: 3, unit: 'days' });
    expect(computeStreaks(habit, done, d('2026-01-08'), 1)).toMatchObject({ current: 0, longest: 3 });
  });

  it('ignores check-ins before the start date', () => {
    const late = makeHabit({ startDate: d('2026-01-05') });
    const done = dates('2026-01-03', '2026-01-04', '2026-01-05');
    expect(computeStreaks(late, done, d('2026-01-05'), 1)).toMatchObject({ current: 1, longest: 1 });
    expect(totalCompletions(late, done, d('2026-01-05'))).toBe(1);
  });

  it('is zero before the habit starts', () => {
    const future = makeHabit({ startDate: d('2026-02-01') });
    expect(computeStreaks(future, dates('2026-01-31'), d('2026-01-31'), 1).current).toBe(0);
  });

  it('spans DST and year boundaries without gaps', () => {
    const h = makeHabit({ startDate: d('2025-12-20') });
    const done = new Set(dateRange(d('2025-12-20'), d('2026-04-05')));
    expect(computeStreaks(h, done, d('2026-04-05'), 1)).toMatchObject({ current: 107, longest: 107 });
  });
});

describe('weekday habits', () => {
  // Mon / Wed / Fri
  const habit = makeHabit({ schedule: { kind: 'weekdays', days: [1, 3, 5] }, startDate: d('2026-01-01') });

  it('skips unscheduled days', () => {
    const done = dates('2026-01-02', '2026-01-05', '2026-01-07', '2026-01-09');
    // Sat 2026-01-10: last scheduled day (Fri) was done
    expect(computeStreaks(habit, done, d('2026-01-10'), 1)).toMatchObject({ current: 4, longest: 4 });
    expect(computeStreaks(habit, done, d('2026-01-11'), 1)).toMatchObject({ current: 4 });
  });

  it('does not count check-ins on unscheduled days', () => {
    const done = dates('2026-01-05', '2026-01-06', '2026-01-07');
    expect(computeStreaks(habit, done, d('2026-01-07'), 1)).toMatchObject({ current: 2 });
  });

  it('breaks when a scheduled day is missed', () => {
    const done = dates('2026-01-05', '2026-01-09');
    expect(computeStreaks(habit, done, d('2026-01-09'), 1)).toMatchObject({ current: 1, longest: 1 });
  });
});

describe('N times per week habits', () => {
  const habit = makeHabit({ schedule: { kind: 'timesPerWeek', times: 3 }, startDate: MON });

  const week = (offset: number, ...days: number[]) => days.map((i) => addDays(MON, offset * 7 + i));

  it('counts weeks that met the quota', () => {
    const done = new Set([...week(0, 0, 2, 4), ...week(1, 1, 3, 5), ...week(2, 0, 1, 2)]);
    expect(computeStreaks(habit, done, addDays(MON, 7 * 3), 1)).toEqual({ current: 3, longest: 3, unit: 'weeks' });
  });

  it('keeps the streak while the current week is in progress', () => {
    const done = new Set([...week(0, 0, 2, 4), ...week(1, 0)]);
    expect(computeStreaks(habit, done, addDays(MON, 9), 1)).toMatchObject({ current: 1 });
  });

  it('extends the streak as soon as the current week meets the quota', () => {
    const done = new Set([...week(0, 0, 2, 4), ...week(1, 0, 1, 2)]);
    expect(computeStreaks(habit, done, addDays(MON, 9), 1)).toMatchObject({ current: 2 });
  });

  it('breaks after a week below quota', () => {
    const done = new Set([...week(0, 0, 2, 4), ...week(1, 0, 1), ...week(2, 0, 1, 2)]);
    expect(computeStreaks(habit, done, addDays(MON, 7 * 3 + 1), 1)).toMatchObject({ current: 1, longest: 1 });
  });

  it('prorates the first partial week', () => {
    // started Saturday: 2 days left in the week, 3/week → ceil(3*2/7) = 1 needed
    const lateStart = makeHabit({ schedule: { kind: 'timesPerWeek', times: 3 }, startDate: d('2026-01-10') });
    const done = dates('2026-01-11');
    expect(computeStreaks(lateStart, done, d('2026-01-12'), 1)).toMatchObject({ current: 1 });
  });

  it('depends on the configured week start', () => {
    // Sun 2026-01-04 + Mon 05 + Tue 06: one Sun-start week, but split across two Mon-start weeks
    const h = makeHabit({ schedule: { kind: 'timesPerWeek', times: 3 }, startDate: d('2025-12-28') });
    const done = dates('2026-01-04', '2026-01-05', '2026-01-06');
    expect(computeStreaks(h, done, d('2026-01-10'), 7)).toMatchObject({ current: 1 });
    expect(computeStreaks(h, done, d('2026-01-10'), 1)).toMatchObject({ current: 0 });
  });
});
