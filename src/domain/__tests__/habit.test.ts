import { parseLocalTime } from '../date/timezone';
import { normalizeSchedule, reorder, sortHabits, validateHabitDraft, type HabitDraft } from '../habit';
import { checkInRejection, groupCheckIns } from '../checkins';
import { createId } from '../id';
import { d, makeHabit } from './fixtures';

const draft = (overrides: Partial<HabitDraft> = {}): HabitDraft => ({
  name: 'Read',
  description: '',
  color: 'blue',
  icon: '📚',
  schedule: { kind: 'daily' },
  reminder: null,
  startDate: d('2026-01-01'),
  ...overrides,
});

describe('validateHabitDraft', () => {
  it('accepts a valid draft and trims text', () => {
    const result = validateHabitDraft(draft({ name: '  Run  ', description: ' 5k ' }));
    expect(result).toEqual({ ok: true, value: expect.objectContaining({ name: 'Run', description: '5k' }) });
  });

  it('requires a name', () => {
    expect(validateHabitDraft(draft({ name: '   ' }))).toEqual({ ok: false, errors: { name: 'nameRequired' } });
  });

  it('limits name and description length', () => {
    const result = validateHabitDraft(draft({ name: 'x'.repeat(61), description: 'y'.repeat(281) }));
    expect(result).toEqual({ ok: false, errors: { name: 'nameTooLong', description: 'descriptionTooLong' } });
  });

  it('requires at least one weekday', () => {
    const result = validateHabitDraft(draft({ schedule: { kind: 'weekdays', days: [] } }));
    expect(result).toEqual({ ok: false, errors: { schedule: 'weekdaysRequired' } });
  });

  it.each([0, 8, 2.5])('rejects %p times per week', (times) => {
    const result = validateHabitDraft(draft({ schedule: { kind: 'timesPerWeek', times } }));
    expect(result).toEqual({ ok: false, errors: { schedule: 'timesPerWeekRange' } });
  });

  it('validates reminder time and start date', () => {
    const result = validateHabitDraft(
      draft({
        reminder: { time: '25:00' as ReturnType<typeof parseLocalTime>, enabled: true },
        startDate: '2026-02-30' as never,
      }),
    );
    expect(result).toEqual({ ok: false, errors: { reminder: 'invalidReminderTime', startDate: 'invalidStartDate' } });
  });

  it('rejects unknown colors', () => {
    expect(validateHabitDraft(draft({ color: 'beige' as never }))).toEqual({
      ok: false,
      errors: { color: 'invalidColor' },
    });
  });

  it('normalizes the schedule', () => {
    const result = validateHabitDraft(draft({ schedule: { kind: 'weekdays', days: [5, 1, 3, 1] } }));
    expect(result.ok && result.value.schedule).toEqual({ kind: 'weekdays', days: [1, 3, 5] });
  });
});

describe('normalizeSchedule', () => {
  it('turns every-day schedules into daily', () => {
    expect(normalizeSchedule({ kind: 'weekdays', days: [1, 2, 3, 4, 5, 6, 7] })).toEqual({ kind: 'daily' });
    expect(normalizeSchedule({ kind: 'timesPerWeek', times: 7 })).toEqual({ kind: 'daily' });
  });

  it('keeps other schedules', () => {
    expect(normalizeSchedule({ kind: 'timesPerWeek', times: 3 })).toEqual({ kind: 'timesPerWeek', times: 3 });
  });
});

describe('ordering', () => {
  it('sorts by sortOrder then createdAt', () => {
    const a = makeHabit({ id: 'a', sortOrder: 1, createdAt: 1 });
    const b = makeHabit({ id: 'b', sortOrder: 0, createdAt: 5 });
    const c = makeHabit({ id: 'c', sortOrder: 0, createdAt: 2 });
    expect(sortHabits([a, b, c]).map((h) => h.id)).toEqual(['c', 'b', 'a']);
  });

  it('reorders and renumbers densely', () => {
    const list = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, sortOrder: i * 10 }));
    expect(reorder(list, 0, 2)).toEqual([
      { id: 'b', sortOrder: 0 },
      { id: 'c', sortOrder: 1 },
      { id: 'a', sortOrder: 2 },
      { id: 'd', sortOrder: 3 },
    ]);
  });

  it('ignores out-of-range moves', () => {
    const list = [{ id: 'a', sortOrder: 0 }];
    expect(reorder(list, 0, 3)).toEqual(list);
  });
});

describe('check-ins', () => {
  const habit = makeHabit({ startDate: d('2026-01-10') });

  it('allows today and past days since the start date', () => {
    expect(checkInRejection(habit, d('2026-01-10'), d('2026-01-12'))).toBeNull();
    expect(checkInRejection(habit, d('2026-01-12'), d('2026-01-12'))).toBeNull();
  });

  it('rejects future, pre-start and archived check-ins', () => {
    expect(checkInRejection(habit, d('2026-01-13'), d('2026-01-12'))).toBe('future');
    expect(checkInRejection(habit, d('2026-01-09'), d('2026-01-12'))).toBe('beforeStart');
    expect(checkInRejection({ ...habit, archivedAt: 1 }, d('2026-01-11'), d('2026-01-12'))).toBe('archived');
  });

  it('groups by habit', () => {
    const grouped = groupCheckIns([
      { habitId: 'a', date: d('2026-01-01') },
      { habitId: 'b', date: d('2026-01-01') },
      { habitId: 'a', date: d('2026-01-02') },
    ]);
    expect([...grouped.get('a')!]).toEqual(['2026-01-01', '2026-01-02']);
    expect(grouped.get('b')!.size).toBe(1);
  });
});

describe('createId', () => {
  it('is time-sortable and random-suffixed', () => {
    let seed = 0;
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const a = createId(1000, rnd);
    const b = createId(2000, rnd);
    expect(a).toHaveLength(19);
    expect(a < b).toBe(true);
    expect(createId(1000, rnd)).not.toBe(a);
  });
});
