import { parseBackup, serializeBackup } from '@/domain/backup';
import { parseLocalDate } from '@/domain/date/localDate';
import { parseLocalTime } from '@/domain/date/timezone';
import type { HabitDraft } from '@/domain/habit';
import { DEFAULT_SETTINGS } from '@/domain/settings';
import { NodeSqliteDatabase } from '@/testing/nodeSqlite';

import { HabitNotFoundError, openRepositories, type Repositories } from '..';

const d = parseLocalDate;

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

let db: NodeSqliteDatabase;
let repos: Repositories;

beforeEach(async () => {
  db = new NodeSqliteDatabase();
  repos = await openRepositories(db);
});

afterEach(() => db.closeAsync());

describe('HabitRepository', () => {
  it('creates and reads habits with every schedule kind', async () => {
    const a = await repos.habits.create(draft({ name: 'A' }), 100, 'a');
    const b = await repos.habits.create(
      draft({
        name: 'B',
        schedule: { kind: 'weekdays', days: [2, 4] },
        reminder: { time: parseLocalTime('07:30'), enabled: true },
      }),
      200,
      'b',
    );
    const c = await repos.habits.create(draft({ name: 'C', schedule: { kind: 'timesPerWeek', times: 3 } }), 300, 'c');

    expect([a.sortOrder, b.sortOrder, c.sortOrder]).toEqual([0, 1, 2]);
    expect(await repos.habits.get('b')).toEqual(b);
    expect((await repos.habits.list()).map((h) => h.schedule)).toEqual([
      { kind: 'daily' },
      { kind: 'weekdays', days: [2, 4] },
      { kind: 'timesPerWeek', times: 3 },
    ]);
  });

  it('updates a habit and bumps updatedAt', async () => {
    await repos.habits.create(draft(), 100, 'a');
    const updated = await repos.habits.update(
      'a',
      draft({ name: 'Read more', schedule: { kind: 'weekdays', days: [1, 2, 3, 4, 5, 6, 7] } }),
      500,
    );
    expect(updated).toMatchObject({ name: 'Read more', schedule: { kind: 'daily' }, createdAt: 100, updatedAt: 500 });
    expect(await repos.habits.get('a')).toEqual(updated);
  });

  it('throws for unknown habits', async () => {
    await expect(repos.habits.update('nope', draft(), 1)).rejects.toBeInstanceOf(HabitNotFoundError);
    await expect(repos.habits.setArchived('nope', true, 1)).rejects.toBeInstanceOf(HabitNotFoundError);
  });

  it('archives and restores', async () => {
    await repos.habits.create(draft(), 100, 'a');
    await repos.habits.create(draft(), 100, 'b');
    await repos.habits.setArchived('a', true, 300);
    expect((await repos.habits.list()).map((h) => h.id)).toEqual(['b']);
    expect((await repos.habits.list({ includeArchived: true })).map((h) => h.id)).toEqual(['a', 'b']);
    expect((await repos.habits.setArchived('a', false, 400)).archivedAt).toBeNull();
  });

  it('reorders, keeping unlisted habits after the listed ones', async () => {
    for (const id of ['a', 'b', 'c', 'd']) await repos.habits.create(draft(), 100, id);
    await repos.habits.reorder(['c', 'a'], 200);
    expect((await repos.habits.list()).map((h) => h.id)).toEqual(['c', 'a', 'b', 'd']);
  });

  it('deletes a habit together with its check-ins', async () => {
    await repos.habits.create(draft(), 100, 'a');
    await repos.checkIns.add('a', d('2026-01-02'), 100);
    await repos.habits.delete('a');
    expect(await repos.habits.get('a')).toBeNull();
    expect(await repos.checkIns.listAll()).toEqual([]);
  });

  it('upsert does not drop existing check-ins', async () => {
    const h = await repos.habits.create(draft(), 100, 'a');
    await repos.checkIns.add('a', d('2026-01-02'), 100);
    await repos.habits.upsert({ ...h, name: 'Changed' });
    expect((await repos.habits.get('a'))!.name).toBe('Changed');
    expect(await repos.checkIns.listAll()).toHaveLength(1);
  });

  it('survives corrupt rows by falling back to safe defaults', async () => {
    await db.runAsync(
      `INSERT INTO habits (id, name, color, schedule_kind, schedule_days, reminder_time, start_date, created_at, updated_at)
       VALUES ('x', 'X', 'chartreuse', 'weekdays', 0, '99:99', 'garbage', 0, 0)`,
    );
    expect(await repos.habits.get('x')).toMatchObject({
      color: 'blue',
      schedule: { kind: 'daily' },
      reminder: null,
      startDate: '1970-01-01',
    });
  });
});

describe('CheckInRepository', () => {
  beforeEach(async () => {
    await repos.habits.create(draft(), 100, 'a');
    await repos.habits.create(draft(), 100, 'b');
  });

  it('adds idempotently and toggles', async () => {
    expect(await repos.checkIns.add('a', d('2026-01-02'), 1)).toBe(true);
    expect(await repos.checkIns.add('a', d('2026-01-02'), 2)).toBe(false);
    expect(await repos.checkIns.toggle('a', d('2026-01-02'), 3)).toBe(false);
    expect(await repos.checkIns.toggle('a', d('2026-01-02'), 4)).toBe(true);
    expect(await repos.checkIns.listForHabit('a')).toEqual([{ habitId: 'a', date: '2026-01-02', createdAt: 4 }]);
  });

  it('lists by date range inclusively', async () => {
    for (const date of ['2026-01-01', '2026-01-02', '2026-01-03']) await repos.checkIns.add('a', d(date), 1);
    await repos.checkIns.add('b', d('2026-01-02'), 1);
    const between = await repos.checkIns.listBetween(d('2026-01-02'), d('2026-01-03'));
    expect(between.map((c) => `${c.habitId}@${c.date}`)).toEqual(['a@2026-01-02', 'b@2026-01-02', 'a@2026-01-03']);
  });

  it('rejects check-ins for unknown habits', async () => {
    await expect(repos.checkIns.add('ghost', d('2026-01-01'), 1)).rejects.toThrow(/FOREIGN KEY/);
  });

  it('insertMany skips duplicates', async () => {
    await repos.checkIns.add('a', d('2026-01-01'), 1);
    const n = await repos.checkIns.insertMany([
      { habitId: 'a', date: d('2026-01-01'), createdAt: 5 },
      { habitId: 'a', date: d('2026-01-02'), createdAt: 5 },
    ]);
    expect(n).toBe(1);
  });
});

describe('SettingsRepository', () => {
  it('returns defaults when empty and persists changes', async () => {
    expect(await repos.settings.load()).toEqual(DEFAULT_SETTINGS);
    await repos.settings.save({ ...DEFAULT_SETTINGS, theme: 'dark', weekStart: 7 });
    expect(await repos.settings.load()).toEqual({ ...DEFAULT_SETTINGS, theme: 'dark', weekStart: 7 });
  });
});

describe('BackupService', () => {
  it('exports and re-imports into a fresh database (replace)', async () => {
    await repos.habits.create(draft({ name: 'A' }), 100, 'a');
    await repos.habits.create(draft({ name: 'B', schedule: { kind: 'weekdays', days: [6, 7] } }), 100, 'b');
    await repos.habits.setArchived('b', true, 200);
    await repos.checkIns.add('a', d('2026-01-01'), 1);
    await repos.checkIns.add('b', d('2026-01-03'), 1);
    await repos.settings.save({ ...DEFAULT_SETTINGS, language: 'cs' });

    const text = serializeBackup(await repos.backup.export(new Date('2026-02-01T00:00:00Z')));

    const other = await openRepositories(new NodeSqliteDatabase());
    await other.habits.create(draft({ name: 'Will be replaced' }), 1, 'z');
    const parsed = parseBackup(text);
    if (!parsed.ok) throw new Error('backup did not parse');
    const plan = await other.backup.import(parsed.backup, 'replace');

    expect(plan.summary).toEqual({ habitsAdded: 2, habitsUpdated: 0, habitsKept: 0, checkIns: 2 });
    expect(await other.habits.list({ includeArchived: true })).toEqual(
      await repos.habits.list({ includeArchived: true }),
    );
    expect(await other.checkIns.listAll()).toEqual(await repos.checkIns.listAll());
    expect((await other.settings.load()).language).toBe('cs');
  });

  it('merges without touching local settings', async () => {
    await repos.habits.create(draft({ name: 'Local' }), 100, 'a');
    await repos.settings.save({ ...DEFAULT_SETTINGS, theme: 'light' });
    const backup = await repos.backup.export(new Date(0));
    await repos.habits.update('a', draft({ name: 'Newer local' }), 999);
    await repos.settings.save({ ...DEFAULT_SETTINGS, theme: 'dark' });

    const plan = await repos.backup.import(
      {
        ...backup,
        habits: [...backup.habits, { ...backup.habits[0]!, id: 'n', name: 'New' }],
        settings: DEFAULT_SETTINGS,
      },
      'merge',
    );
    expect(plan.summary).toMatchObject({ habitsAdded: 1, habitsKept: 1 });
    expect((await repos.habits.get('a'))!.name).toBe('Newer local');
    expect((await repos.habits.get('n'))!.name).toBe('New');
    expect((await repos.settings.load()).theme).toBe('dark');
  });

  it('rolls back the whole import on failure', async () => {
    await repos.habits.create(draft({ name: 'Keep me' }), 100, 'a');
    const backup = await repos.backup.export(new Date(0));
    const broken = { ...backup, checkIns: [{ habitId: 'missing', date: d('2026-01-01'), createdAt: 1 }] };
    await expect(repos.backup.import(broken, 'replace')).rejects.toThrow();
    expect((await repos.habits.list()).map((h) => h.name)).toEqual(['Keep me']);
  });
});
