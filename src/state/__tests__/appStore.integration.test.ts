import type { LocalDate } from '@/domain/date/localDate';
import { parseLocalTime } from '@/domain/date/timezone';
import { createTestContext, habitDraft, type TestContext } from '@/testing/testServices';

const d = (s: string) => s as LocalDate;
let ctx: TestContext;

beforeEach(async () => {
  ctx = await createTestContext({ today: d('2026-03-10') });
  await ctx.store.getState().load();
});

const state = () => ctx.store.getState();

describe('app store', () => {
  it('loads persisted data', async () => {
    await ctx.repos.habits.create(habitDraft(), 1, 'a');
    await ctx.repos.checkIns.add('a', d('2026-03-09'), 1);
    await state().load();
    expect(state()).toMatchObject({
      status: 'ready',
      habits: [expect.objectContaining({ id: 'a' })],
      checkIns: [expect.objectContaining({ date: '2026-03-09' })],
    });
  });

  it('reports load failures', async () => {
    jest.spyOn(ctx.repos.habits, 'list').mockRejectedValueOnce(new Error('boom'));
    await state().load();
    expect(state().status).toBe('error');
    expect(String(state().error)).toContain('boom');
  });

  it('creates, updates and deletes habits, keeping reminders in sync', async () => {
    const habit = await state().createHabit(habitDraft({ reminder: { time: parseLocalTime('07:00'), enabled: true } }));
    expect(state().habits).toHaveLength(1);
    expect([...ctx.scheduler.scheduled.keys()]).toEqual([`habit-${habit.id}-daily`]);

    await state().updateHabit(habit.id, habitDraft({ reminder: { time: parseLocalTime('07:00'), enabled: false } }));
    expect(ctx.scheduler.scheduled.size).toBe(0);

    await state().toggleCheckIn(habit.id, d('2026-03-10'));
    await state().deleteHabit(habit.id);
    expect(state().habits).toEqual([]);
    expect(state().checkIns).toEqual([]);
  });

  it('rejects invalid check-ins without touching storage', async () => {
    const habit = await state().createHabit(habitDraft({ startDate: d('2026-03-05') }));
    expect(await state().toggleCheckIn(habit.id, d('2026-03-11'))).toBe('future');
    expect(await state().toggleCheckIn(habit.id, d('2026-03-04'))).toBe('beforeStart');
    expect(await state().toggleCheckIn('missing', d('2026-03-10'))).toBe('archived');
    expect(await ctx.repos.checkIns.listAll()).toEqual([]);
  });

  it('uses the clock to decide what "today" is', async () => {
    const habit = await state().createHabit(habitDraft());
    ctx.clock.set(d('2026-03-11'), '00:30');
    expect(await state().toggleCheckIn(habit.id, d('2026-03-11'))).toBeNull();
  });

  it('moves habits within the active list', async () => {
    const a = await state().createHabit(habitDraft({ name: 'A' }));
    const b = await state().createHabit(habitDraft({ name: 'B' }));
    await state().moveHabit(a.id, 1);
    expect(state().habits.map((h) => h.name)).toEqual(['B', 'A']);
    await state().moveHabit(b.id, -1);
    expect(state().habits.map((h) => h.name)).toEqual(['B', 'A']);
  });

  it('does not fail edits when reminder scheduling fails', async () => {
    ctx.scheduler.schedule = () => Promise.reject(new Error('os said no'));
    const habit = await state().createHabit(habitDraft({ reminder: { time: parseLocalTime('07:00'), enabled: true } }));
    expect(state().habits.map((h) => h.id)).toEqual([habit.id]);
    expect(ctx.errors.map((e) => e.context)).toEqual(['syncReminders']);
  });

  it('reschedules reminder text when the language changes', async () => {
    await state().createHabit(habitDraft({ reminder: { time: parseLocalTime('07:00'), enabled: true } }));
    expect([...ctx.scheduler.scheduled.values()][0]!.body).toMatch(/^Time to check in/);
    await state().updateSettings({ language: 'cs' });
    expect([...ctx.scheduler.scheduled.values()][0]!.body).toMatch(/^Čas na splnění/);
    expect((await ctx.repos.settings.load()).language).toBe('cs');
  });

  it('imports a backup and reloads everything', async () => {
    const other = await createTestContext();
    await other.repos.habits.create(habitDraft({ name: 'From backup' }), 1, 'x');
    await other.repos.settings.save({ theme: 'dark', language: 'en', weekStart: 7, remindersEnabled: true });
    const plan = await state().importBackup(await other.repos.backup.export(new Date(0)), 'replace');
    expect(plan.summary.habitsAdded).toBe(1);
    expect(state().habits.map((h) => h.name)).toEqual(['From backup']);
    expect(state().settings).toMatchObject({ theme: 'dark', weekStart: 7 });
  });
});
