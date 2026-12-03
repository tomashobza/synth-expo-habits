import { createBackup, parseBackup, planImport, serializeBackup } from '../backup';
import { DEFAULT_SETTINGS, settingsFromRecord, settingsToRecord } from '../settings';
import { d, makeHabit } from './fixtures';

const habit = makeHabit({ id: 'a', updatedAt: 100 });
const checkIns = [
  { habitId: 'a', date: d('2026-01-02'), createdAt: 10 },
  { habitId: 'a', date: d('2026-01-01'), createdAt: 5 },
];

const exported = () =>
  createBackup([habit], checkIns, { ...DEFAULT_SETTINGS, weekStart: 7 }, new Date('2026-02-01T10:00:00Z'));

describe('createBackup / parseBackup', () => {
  it('round-trips', () => {
    const result = parseBackup(serializeBackup(exported()));
    expect(result).toEqual({ ok: true, warnings: [], backup: exported() });
  });

  it('sorts check-ins for stable output', () => {
    expect(exported().checkIns.map((c) => c.date)).toEqual(['2026-01-01', '2026-01-02']);
  });

  it('rejects invalid JSON', () => {
    expect(parseBackup('{nope')).toEqual({ ok: false, error: { code: 'invalidJson' } });
  });

  it('rejects other formats', () => {
    expect(parseBackup('[]')).toEqual({ ok: false, error: { code: 'wrongFormat' } });
    expect(parseBackup('{"format":"something"}')).toEqual({ ok: false, error: { code: 'wrongFormat' } });
  });

  it('rejects unsupported versions', () => {
    const text = JSON.stringify({ ...exported(), version: 2 });
    expect(parseBackup(text)).toEqual({ ok: false, error: { code: 'unsupportedVersion', version: 2 } });
  });

  it('reports schema issues with paths', () => {
    const bad = exported();
    const text = JSON.stringify({
      ...bad,
      habits: [{ ...bad.habits[0], schedule: { kind: 'weekdays', days: [0] }, startDate: '2026-02-31' }],
    });
    const result = parseBackup(text);
    expect(result.ok).toBe(false);
    if (result.ok || result.error.code !== 'invalidData') throw new Error('expected invalidData');
    expect(result.error.issues).toEqual(
      expect.arrayContaining([
        expect.stringContaining('habits.0.schedule.days.0'),
        expect.stringContaining('habits.0.startDate'),
      ]),
    );
  });

  it('rejects duplicate habit ids', () => {
    const text = JSON.stringify({ ...exported(), habits: [habit, habit] });
    expect(parseBackup(text)).toEqual({
      ok: false,
      error: { code: 'invalidData', issues: ['habits: duplicate id "a"'] },
    });
  });

  it('drops orphaned and duplicate check-ins with warnings', () => {
    const text = JSON.stringify({
      ...exported(),
      checkIns: [...checkIns, checkIns[0], { habitId: 'ghost', date: '2026-01-01', createdAt: 1 }],
    });
    const result = parseBackup(text);
    expect(result.ok && result.warnings).toEqual(['orphanedCheckIns:1', 'duplicateCheckIns:1']);
    expect(result.ok && result.backup.checkIns).toHaveLength(2);
  });

  it('fills optional fields with defaults', () => {
    const { description, icon, reminder, archivedAt, sortOrder, ...minimal } = habit;
    void [description, icon, reminder, archivedAt, sortOrder];
    const text = JSON.stringify({ ...exported(), habits: [minimal], settings: undefined });
    const result = parseBackup(text);
    expect(result.ok && result.backup.habits[0]).toEqual({ ...habit, icon: '' });
    expect(result.ok && result.backup.settings).toEqual(DEFAULT_SETTINGS);
  });
});

describe('planImport', () => {
  const backup = (() => {
    const r = parseBackup(
      serializeBackup(
        createBackup(
          [
            makeHabit({ id: 'a', name: 'Backup A', updatedAt: 200 }),
            makeHabit({ id: 'b', updatedAt: 50 }),
            makeHabit({ id: 'n' }),
          ],
          [
            { habitId: 'a', date: d('2026-01-01'), createdAt: 1 },
            { habitId: 'b', date: d('2026-01-03'), createdAt: 1 },
          ],
          DEFAULT_SETTINGS,
          new Date(0),
        ),
      ),
    );
    if (!r.ok) throw new Error('fixture');
    return r.backup;
  })();

  const local = [makeHabit({ id: 'a', updatedAt: 100 }), makeHabit({ id: 'b', name: 'Local B', updatedAt: 300 })];
  const localCheckIns = [{ habitId: 'a', date: d('2026-01-01'), createdAt: 1 }];

  it('replace takes everything from the backup', () => {
    const plan = planImport(local, localCheckIns, backup, 'replace');
    expect(plan.habits).toHaveLength(3);
    expect(plan.checkIns).toHaveLength(2);
    expect(plan.summary).toEqual({ habitsAdded: 3, habitsUpdated: 0, habitsKept: 0, checkIns: 2 });
  });

  it('merge keeps newer local habits and unions check-ins', () => {
    const plan = planImport(local, localCheckIns, backup, 'merge');
    expect(plan.habits.map((h) => h.id).sort()).toEqual(['a', 'n']);
    expect(plan.habits.find((h) => h.id === 'a')!.name).toBe('Backup A');
    expect(plan.checkIns).toEqual([{ habitId: 'b', date: '2026-01-03', createdAt: 1 }]);
    expect(plan.summary).toEqual({ habitsAdded: 1, habitsUpdated: 1, habitsKept: 1, checkIns: 1 });
  });
});

describe('settings records', () => {
  it('round-trips', () => {
    const s = { theme: 'dark', language: 'cs', weekStart: 7, remindersEnabled: false } as const;
    expect(settingsFromRecord(settingsToRecord(s))).toEqual(s);
  });

  it('falls back to defaults for unknown values', () => {
    expect(settingsFromRecord({ theme: 'neon', language: 'de', weekStart: '3', remindersEnabled: 'yes' })).toEqual(
      DEFAULT_SETTINGS,
    );
  });
});
