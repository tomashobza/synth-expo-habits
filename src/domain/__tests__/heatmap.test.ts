import { buildHeatmap, dailyTotals, heatLevel, monthGrid, orderedWeekdays } from '../heatmap';
import { d, makeHabit } from './fixtures';

describe('heatLevel', () => {
  it('maps completion ratio to 0-4', () => {
    expect(heatLevel(0, 3)).toBe(0);
    expect(heatLevel(1, 4)).toBe(1);
    expect(heatLevel(1, 3)).toBe(2);
    expect(heatLevel(2, 3)).toBe(3);
    expect(heatLevel(3, 3)).toBe(4);
    expect(heatLevel(5, 3)).toBe(4);
    expect(heatLevel(1, 0)).toBe(4);
    expect(heatLevel(1, 100)).toBe(1);
  });
});

describe('dailyTotals', () => {
  const daily = makeHabit({ id: 'a', startDate: d('2026-01-01') });
  const mon = makeHabit({ id: 'b', schedule: { kind: 'weekdays', days: [1] }, startDate: d('2026-01-01') });
  const archived = { ...makeHabit({ id: 'c', startDate: d('2026-01-01') }), endDate: d('2026-01-04') };

  it('counts due habits per day respecting start, weekdays and archive date', () => {
    const totals = dailyTotals([daily, mon, archived], [], d('2026-01-04'), d('2026-01-06'));
    expect(totals.get(d('2026-01-04'))).toEqual({ completed: 0, due: 2 });
    expect(totals.get(d('2026-01-05'))).toEqual({ completed: 0, due: 2 });
    expect(totals.get(d('2026-01-06'))).toEqual({ completed: 0, due: 1 });
  });

  it('counts check-ins, ignoring unknown habits and dates outside the range', () => {
    const totals = dailyTotals(
      [daily, mon],
      [
        { habitId: 'a', date: d('2026-01-05'), createdAt: 0 },
        { habitId: 'b', date: d('2026-01-05'), createdAt: 0 },
        { habitId: 'zzz', date: d('2026-01-05'), createdAt: 0 },
        { habitId: 'a', date: d('2025-12-31'), createdAt: 0 },
      ],
      d('2026-01-05'),
      d('2026-01-05'),
    );
    expect(totals.get(d('2026-01-05'))).toEqual({ completed: 2, due: 2 });
    expect(totals.size).toBe(1);
  });
});

describe('buildHeatmap', () => {
  it('builds full week columns ending at the week of `end`', () => {
    const totals = new Map([[d('2026-01-07'), { completed: 1, due: 1 }]]);
    const map = buildHeatmap(totals, d('2026-01-07'), 3, 1);
    expect(map.weeks).toHaveLength(3);
    expect(map.weeks.every((w) => w.length === 7)).toBe(true);
    expect(map.weeks[0]![0]!.date).toBe('2025-12-22');
    expect(map.weeks[2]![2]).toEqual({ date: '2026-01-07', completed: 1, due: 1, level: 4, inRange: true });
    expect(map.weeks[2]![3]!.inRange).toBe(false);
    expect(map.maxCompleted).toBe(1);
  });

  it('honours Sunday week start', () => {
    const map = buildHeatmap(new Map(), d('2026-01-07'), 1, 7);
    expect(map.weeks[0]![0]!.date).toBe('2026-01-04');
  });

  it('labels the first column and every column containing the 1st', () => {
    const map = buildHeatmap(new Map(), d('2026-03-10'), 12, 1);
    expect(map.monthStarts).toEqual([
      { weekIndex: 0, month: 12, year: 2025 },
      { weekIndex: 1, month: 1, year: 2026 },
      { weekIndex: 5, month: 2, year: 2026 },
      { weekIndex: 9, month: 3, year: 2026 },
    ]);
  });
});

describe('monthGrid', () => {
  it('pads leading and trailing days', () => {
    // Feb 2026 starts on a Sunday
    const grid = monthGrid(2026, 2, 1);
    expect(grid.rows[0]).toEqual([null, null, null, null, null, null, '2026-02-01']);
    expect(grid.rows).toHaveLength(5);
    expect(grid.rows[4]!.filter(Boolean)).toEqual([
      '2026-02-23',
      '2026-02-24',
      '2026-02-25',
      '2026-02-26',
      '2026-02-27',
      '2026-02-28',
    ]);
    const sunday = monthGrid(2026, 2, 7);
    expect(sunday.rows).toHaveLength(4);
    expect(sunday.rows[0]![0]).toBe('2026-02-01');
  });
});

describe('orderedWeekdays', () => {
  it('starts on the configured day', () => {
    expect(orderedWeekdays(1)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(orderedWeekdays(7)).toEqual([7, 1, 2, 3, 4, 5, 6]);
  });
});
