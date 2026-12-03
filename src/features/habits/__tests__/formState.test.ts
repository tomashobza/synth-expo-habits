import { d, makeHabit } from '../../../domain/__tests__/fixtures';
import { formToDraft, initialFormValues, validateForm } from '../formState';

describe('habit form state', () => {
  it('starts new habits today with sensible defaults', () => {
    expect(initialFormValues(null, d('2026-03-10'))).toMatchObject({
      scheduleKind: 'daily',
      days: [1, 2, 3, 4, 5],
      times: 3,
      startDate: '2026-03-10',
      reminderEnabled: false,
      reminderTime: '09:00',
    });
  });

  it('round-trips an existing habit', () => {
    const habit = makeHabit({
      schedule: { kind: 'weekdays', days: [2, 4] },
      reminder: { time: '07:15' as never, enabled: true },
    });
    const draft = formToDraft(initialFormValues(habit, d('2026-03-10')));
    expect(draft).toEqual({
      name: habit.name,
      description: habit.description,
      icon: habit.icon,
      color: habit.color,
      schedule: habit.schedule,
      reminder: habit.reminder,
      startDate: habit.startDate,
    });
  });

  it('ignores a malformed reminder time while the reminder is off', () => {
    const values = { ...initialFormValues(null, d('2026-03-10')), name: 'x', reminderTime: 'later' };
    expect(validateForm(values)).toMatchObject({ ok: true, value: { reminder: null } });
    expect(validateForm({ ...values, reminderEnabled: true })).toMatchObject({
      ok: false,
      errors: { reminder: 'invalidReminderTime' },
    });
  });

  it('keeps a disabled but valid reminder so re-enabling restores it', () => {
    const values = { ...initialFormValues(null, d('2026-03-10')), name: 'x', reminderTime: '06:00' };
    expect(validateForm(values)).toMatchObject({ ok: true, value: { reminder: { time: '06:00', enabled: false } } });
  });
});
