import { zonedToInstant, parseLocalTime } from '@/domain/date/timezone';

import { d, makeHabit } from '../../../domain/__tests__/fixtures';
import { buildCalendarHeatmap, HEATMAP_WEEKS } from '../calendarModel';

const zone = 'Europe/Prague';
const cellFor = (map: ReturnType<typeof buildCalendarHeatmap>, date: string) =>
  map.weeks.flat().find((c) => c.date === date);

describe('buildCalendarHeatmap', () => {
  const habits = [
    makeHabit({ id: 'a', startDate: d('2026-03-01') }),
    makeHabit({ id: 'b', startDate: d('2026-03-01') }),
  ];
  const checkIns = [
    { habitId: 'a', date: d('2026-03-05'), createdAt: 0 },
    { habitId: 'b', date: d('2026-03-05'), createdAt: 0 },
  ];

  it('covers the configured number of weeks', () => {
    const map = buildCalendarHeatmap(habits, checkIns, null, d('2026-03-10'), 1, zone);
    expect(map.weeks).toHaveLength(HEATMAP_WEEKS);
    expect(cellFor(map, '2026-03-05')).toMatchObject({ completed: 2, due: 2, level: 4 });
  });

  it('filters to one habit', () => {
    const map = buildCalendarHeatmap(habits, checkIns, 'a', d('2026-03-10'), 1, zone);
    expect(cellFor(map, '2026-03-05')).toMatchObject({ completed: 1, due: 1 });
  });

  it('stops counting archived habits after the local archive day', () => {
    // archived at 00:30 Prague on Mar 7, which is still Mar 6 in UTC
    const archivedAt = zonedToInstant(d('2026-03-07'), parseLocalTime('00:30'), zone);
    const map = buildCalendarHeatmap([{ ...habits[0]!, archivedAt }, habits[1]!], [], null, d('2026-03-10'), 1, zone);
    expect(cellFor(map, '2026-03-07')!.due).toBe(2);
    expect(cellFor(map, '2026-03-08')!.due).toBe(1);
  });
});
