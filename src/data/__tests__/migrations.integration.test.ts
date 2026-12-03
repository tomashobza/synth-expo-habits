import { NodeSqliteDatabase } from '@/testing/nodeSqlite';

import {
  DatabaseTooNewError,
  getSchemaVersion,
  LATEST_VERSION,
  maskToWeekdays,
  migrate,
  MigrationError,
  MIGRATIONS,
  weekdaysToMask,
} from '../migrations';

const columns = async (db: NodeSqliteDatabase, table: string) =>
  (await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`)).map((c) => c.name);

describe('migrate', () => {
  it('creates the latest schema on a fresh database', async () => {
    const db = new NodeSqliteDatabase();
    expect(await migrate(db)).toEqual([1, 2]);
    expect(await getSchemaVersion(db)).toBe(LATEST_VERSION);
    expect(await columns(db, 'habits')).toEqual(
      expect.arrayContaining(['schedule_kind', 'schedule_days', 'schedule_times']),
    );
    expect(await columns(db, 'habits')).not.toContain('schedule_json');
  });

  it('is idempotent', async () => {
    const db = new NodeSqliteDatabase();
    await migrate(db);
    expect(await migrate(db)).toEqual([]);
  });

  it('enables foreign keys so deleting a habit cascades to check-ins', async () => {
    const db = new NodeSqliteDatabase();
    await migrate(db);
    await db.runAsync(
      `INSERT INTO habits (id, name, color, start_date, created_at, updated_at) VALUES ('a', 'A', 'blue', '2026-01-01', 0, 0)`,
    );
    await db.runAsync(`INSERT INTO check_ins (habit_id, date, created_at) VALUES ('a', '2026-01-01', 0)`);
    await db.runAsync(`DELETE FROM habits WHERE id = 'a'`);
    expect(await db.getAllAsync('SELECT * FROM check_ins')).toEqual([]);
  });

  it('upgrades v1 data by splitting schedule_json into columns', async () => {
    const db = new NodeSqliteDatabase();
    await migrate(db, MIGRATIONS, 1);
    const insert = (id: string, json: string) =>
      db.runAsync(
        `INSERT INTO habits (id, name, color, schedule_json, start_date, created_at, updated_at)
         VALUES (?, ?, 'blue', ?, '2026-01-01', 0, 0)`,
        id,
        id,
        json,
      );
    await insert('daily', '{"kind":"daily"}');
    await insert('mwf', '{"kind":"weekdays","days":[1,3,5]}');
    await insert('quota', '{"kind":"timesPerWeek","times":4}');
    await insert('broken', 'not json');
    await insert('empty', '{"kind":"weekdays","days":[]}');

    expect(await migrate(db)).toEqual([2]);
    const rows = await db.getAllAsync<{
      id: string;
      schedule_kind: string;
      schedule_days: number;
      schedule_times: number;
    }>('SELECT id, schedule_kind, schedule_days, schedule_times FROM habits ORDER BY id');
    expect(rows).toEqual([
      { id: 'broken', schedule_kind: 'daily', schedule_days: 0, schedule_times: 0 },
      { id: 'daily', schedule_kind: 'daily', schedule_days: 0, schedule_times: 0 },
      { id: 'empty', schedule_kind: 'daily', schedule_days: 0, schedule_times: 0 },
      { id: 'mwf', schedule_kind: 'weekdays', schedule_days: 0b10101, schedule_times: 0 },
      { id: 'quota', schedule_kind: 'timesPerWeek', schedule_days: 0, schedule_times: 4 },
    ]);
  });

  it('rolls back a failing migration and reports its version', async () => {
    const db = new NodeSqliteDatabase();
    const failing = [
      ...MIGRATIONS,
      {
        version: 3,
        name: 'broken',
        async up(d: NodeSqliteDatabase) {
          await d.execAsync('CREATE TABLE half_done (x INTEGER)');
          await d.execAsync('THIS IS NOT SQL');
        },
      },
    ];
    const error = await migrate(db, failing).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(MigrationError);
    expect((error as MigrationError).version).toBe(3);
    expect(await getSchemaVersion(db)).toBe(2);
    expect(await db.getAllAsync(`SELECT name FROM sqlite_master WHERE name = 'half_done'`)).toEqual([]);
  });

  it('refuses to open a database from a newer app version', async () => {
    const db = new NodeSqliteDatabase();
    await db.execAsync('PRAGMA user_version = 99');
    await expect(migrate(db)).rejects.toBeInstanceOf(DatabaseTooNewError);
  });
});

describe('weekday masks', () => {
  it('round-trips', () => {
    expect(weekdaysToMask([1, 7])).toBe(0b1000001);
    expect(maskToWeekdays(0b1000001)).toEqual([1, 7]);
    expect(maskToWeekdays(weekdaysToMask([2, 3, 4]))).toEqual([2, 3, 4]);
  });
});
