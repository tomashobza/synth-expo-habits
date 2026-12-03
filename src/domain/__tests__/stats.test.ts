import type { Schedule } from '../habit';
import { dateRange } from '../date/localDate';
import {
  isScheduledOn,
  nextScheduledDate,
  proratedWeeklyTarget,
  scheduledDatesBetween,
  scheduledDaysPerWeek,
  statusOn,
  weekProgress,
} from '../schedule';
import { combineRates, completionRate, trailingWindow, weekdayBreakdown } from '../stats';
import { d, dates, makeHabit } from './fixtures';

describe('schedule', () => {
  const mwf: Schedule = { kind: 'weekdays', days: [1, 3, 5] };

  it('knows which days are scheduled', () => {
    expect(isScheduledOn({ kind: 'daily' }, d('2026-01-04'))).toBe(true);
    expect(isScheduledOn({ kind: 'weekdays', days: [1, 3, 5] }, d('2026-01-05'))).toBe(true);
    expect(isScheduledOn({ kind: 'weekdays', days: [1, 3, 5] }, d('2026-01-06'))).toBe(false);
    expect(isScheduledOn({ kind: 'timesPerWeek', times: 2 }, d('2026-01-06'))).toBe(true);
  });

  it('counts days per week', () => {
    expect(scheduledDaysPerWeek({ kind: 'daily' })).toBe(7);
    expect(scheduledDaysPerWeek({ kind: 'weekdays', days: [1, 3, 5] })).toBe(3);
    expect(scheduledDaysPerWeek({ kind: 'timesPerWeek', times: 4 })).toBe(4);
  });

  it('prorates weekly targets', () => {
    expect(proratedWeeklyTarget(3, 7)).toBe(3);
    expect(proratedWeeklyTarget(3, 2)).toBe(1);
    expect(proratedWeeklyTarget(6, 1)).toBe(1);
    expect(proratedWeeklyTarget(5, 4)).toBe(3);
    expect(proratedWeeklyTarget(3, 0)).toBe(0);
  });

  it('lists scheduled dates clipped to the start date', () => {
    const habit = makeHabit({ schedule: { kind: 'weekdays', days: [1, 3, 5] }, startDate: d('2026-01-06') });
    expect(scheduledDatesBetween(habit, d('2026-01-01'), d('2026-01-12'))).toEqual([
      '2026-01-07',
      '2026-01-09',
      '2026-01-12',
    ]);
  });

  it('finds the next scheduled date', () => {
    expect(nextScheduledDate({ kind: 'weekdays', days: [1, 3, 5] }, d('2026-01-10'))).toBe('2026-01-12');
    expect(nextScheduledDate({ kind: 'weekdays', days: [] }, d('2026-01-10'))).toBeNull();
    expect(nextScheduledDate({ kind: 'daily' }, d('2026-01-10'))).toBe('2026-01-10');
  });

  it('computes week progress for the containing week', () => {
    const habit = makeHabit({ schedule: { kind: 'timesPerWeek', times: 3 }, startDate: d('2026-01-01') });
    const done = dates('2026-01-04', '2026-01-05', '2026-01-07');
    expect(weekProgress(habit, done, d('2026-01-08'), 1)).toEqual({ weekStart: '2026-01-05', done: 2, target: 3 });
    // Sunday-start week containing Jan 8 begins Jan 4
    expect(weekProgress(habit, done, d('2026-01-08'), 7)).toEqual({ weekStart: '2026-01-04', done: 3, target: 3 });
  });

  it('reports the status for a given day', () => {
    const habit = makeHabit({ schedule: mwf, startDate: d('2026-01-05') });
    expect(statusOn(habit, dates('2026-01-05'), d('2026-01-05'), 1)).toEqual({ kind: 'due', done: true });
    expect(statusOn(habit, new Set(), d('2026-01-06'), 1)).toEqual({ kind: 'notScheduled', done: false });
    expect(statusOn(habit, new Set(), d('2026-01-04'), 1)).toEqual({ kind: 'notStarted' });
    const weekly = makeHabit({ schedule: { kind: 'timesPerWeek', times: 2 }, startDate: d('2026-01-05') });
    expect(statusOn(weekly, dates('2026-01-05'), d('2026-01-06'), 1)).toEqual({
      kind: 'weekly',
      done: false,
      progress: { weekStart: '2026-01-05', done: 1, target: 2 },
    });
  });
});

describe('completionRate', () => {
  it('is null when nothing was expected', () => {
    const habit = makeHabit({ startDate: d('2026-02-01') });
    expect(completionRate(habit, new Set(), d('2026-01-01'), d('2026-01-31'), d('2026-01-31'), 1)).toEqual({
      completed: 0,
      expected: 0,
      rate: null,
    });
  });

  it('counts scheduled days for daily habits and leaves out an unfinished today', () => {
    const habit = makeHabit({ startDate: d('2026-01-01') });
    const done = dates('2026-01-01', '2026-01-02', '2026-01-04');
    expect(completionRate(habit, done, d('2026-01-01'), d('2026-01-05'), d('2026-01-05'), 1)).toEqual({
      completed: 3,
      expected: 4,
      rate: 0.75,
    });
    const doneToday = dates('2026-01-01', '2026-01-02', '2026-01-04', '2026-01-05');
    expect(completionRate(habit, doneToday, d('2026-01-01'), d('2026-01-05'), d('2026-01-05'), 1).rate).toBe(0.8);
  });

  it('ignores check-ins on unscheduled days for weekday habits', () => {
    const habit = makeHabit({ schedule: { kind: 'weekdays', days: [1, 3, 5] }, startDate: d('2026-01-05') });
    const done = dates('2026-01-05', '2026-01-06', '2026-01-09');
    // scheduled: 5, 7, 9 → 2 of 3
    expect(completionRate(habit, done, d('2026-01-05'), d('2026-01-11'), d('2026-01-11'), 1)).toMatchObject({
      completed: 2,
      expected: 3,
    });
  });

  it('does not exceed 100% for weekly habits that overshoot', () => {
    const habit = makeHabit({ schedule: { kind: 'timesPerWeek', times: 2 }, startDate: d('2026-01-05') });
    const done = new Set(dateRange(d('2026-01-05'), d('2026-01-11')));
    expect(completionRate(habit, done, d('2026-01-05'), d('2026-01-18'), d('2026-01-19'), 1)).toEqual({
      completed: 2,
      expected: 4,
      rate: 0.5,
    });
  });

  it('leaves out the in-progress week until it is met', () => {
    const habit = makeHabit({ schedule: { kind: 'timesPerWeek', times: 2 }, startDate: d('2026-01-05') });
    const done = dates('2026-01-05', '2026-01-06', '2026-01-12');
    const today = d('2026-01-13');
    expect(completionRate(habit, done, d('2026-01-05'), today, today, 1)).toMatchObject({ completed: 2, expected: 2 });
    const met = dates('2026-01-05', '2026-01-06', '2026-01-12', '2026-01-13');
    expect(completionRate(habit, met, d('2026-01-05'), today, today, 1)).toMatchObject({ completed: 4, expected: 4 });
  });

  it('prorates weeks clipped by the window start', () => {
    const habit = makeHabit({ schedule: { kind: 'timesPerWeek', times: 3 }, startDate: d('2025-12-01') });
    // window starts Friday 2026-01-09: 3 visible days → target ceil(9/7) = 2
    const done = dates('2026-01-10');
    expect(completionRate(habit, done, d('2026-01-09'), d('2026-01-11'), d('2026-01-20'), 1)).toMatchObject({
      completed: 1,
      expected: 2,
    });
  });

  it('combines rates by summing counts', () => {
    expect(
      combineRates([
        { completed: 1, expected: 2, rate: 0.5 },
        { completed: 3, expected: 3, rate: 1 },
        { completed: 0, expected: 0, rate: null },
      ]),
    ).toEqual({ completed: 4, expected: 5, rate: 0.8 });
  });

  it('builds trailing windows', () => {
    expect(trailingWindow(d('2026-03-01'), 30)).toEqual({ start: '2026-01-31', end: '2026-03-01' });
  });
});

describe('weekdayBreakdown', () => {
  it('reports completions per weekday', () => {
    const habit = makeHabit({ schedule: { kind: 'weekdays', days: [1, 3] }, startDate: d('2026-01-05') });
    const done = dates('2026-01-05', '2026-01-12', '2026-01-14');
    const rows = weekdayBreakdown(habit, done, d('2026-01-05'), d('2026-01-18'), d('2026-01-18'));
    expect(rows.find((r) => r.weekday === 1)).toEqual({ weekday: 1, completed: 2, expected: 2 });
    expect(rows.find((r) => r.weekday === 3)).toEqual({ weekday: 3, completed: 1, expected: 2 });
    expect(rows.find((r) => r.weekday === 2)).toEqual({ weekday: 2, completed: 0, expected: 0 });
  });
});
