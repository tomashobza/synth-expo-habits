import { WEEKDAYS, type Weekday } from '@/domain/date/localDate';

import type { SqlDatabase } from './database';

export interface Migration {
  version: number;
  name: string;
  up(db: SqlDatabase): Promise<void>;
}

export class MigrationError extends Error {
  constructor(
    readonly version: number,
    override readonly cause: unknown,
  ) {
    super(`Migration ${version} failed: ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = 'MigrationError';
  }
}

export class DatabaseTooNewError extends Error {
  constructor(
    readonly found: number,
    readonly supported: number,
  ) {
    super(`Database schema v${found} is newer than this app supports (v${supported})`);
    this.name = 'DatabaseTooNewError';
  }
}

export function weekdaysToMask(days: readonly Weekday[]): number {
  return days.reduce((mask, d) => mask | (1 << (d - 1)), 0);
}

export function maskToWeekdays(mask: number): Weekday[] {
  return WEEKDAYS.filter((d) => (mask & (1 << (d - 1))) !== 0);
}

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: 'initial schema',
    async up(db) {
      await db.execAsync(`
        CREATE TABLE habits (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          color TEXT NOT NULL,
          icon TEXT NOT NULL DEFAULT '',
          schedule_json TEXT NOT NULL,
          reminder_time TEXT,
          reminder_enabled INTEGER NOT NULL DEFAULT 0,
          start_date TEXT NOT NULL,
          archived_at INTEGER,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE check_ins (
          habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
          date TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          PRIMARY KEY (habit_id, date)
        );
        CREATE INDEX check_ins_date ON check_ins(date);
        CREATE TABLE settings (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
      `);
    },
  },
  {
    version: 2,
    name: 'schedule columns',
    // note: schedule_json could not be queried or indexed; split it into typed columns
    async up(db) {
      await db.execAsync(`
        ALTER TABLE habits ADD COLUMN schedule_kind TEXT NOT NULL DEFAULT 'daily';
        ALTER TABLE habits ADD COLUMN schedule_days INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE habits ADD COLUMN schedule_times INTEGER NOT NULL DEFAULT 0;
      `);
      const rows = await db.getAllAsync<{ id: string; schedule_json: string }>('SELECT id, schedule_json FROM habits');
      for (const row of rows) {
        const { kind, days, times } = legacySchedule(row.schedule_json);
        await db.runAsync(
          'UPDATE habits SET schedule_kind = ?, schedule_days = ?, schedule_times = ? WHERE id = ?',
          kind,
          days,
          times,
          row.id,
        );
      }
      await db.execAsync(`
        ALTER TABLE habits DROP COLUMN schedule_json;
        CREATE INDEX habits_active ON habits(archived_at, sort_order);
      `);
    },
  },
];

function legacySchedule(json: string): { kind: string; days: number; times: number } {
  try {
    const s = JSON.parse(json) as { kind?: unknown; days?: unknown; times?: unknown };
    if (s.kind === 'weekdays' && Array.isArray(s.days)) {
      const days = s.days.filter((d): d is Weekday => WEEKDAYS.includes(d));
      if (days.length > 0) return { kind: 'weekdays', days: weekdaysToMask(days), times: 0 };
    }
    if (s.kind === 'timesPerWeek' && typeof s.times === 'number' && s.times >= 1 && s.times <= 7) {
      return { kind: 'timesPerWeek', days: 0, times: Math.round(s.times) };
    }
  } catch {
    // corrupt rows fall back to daily rather than blocking the upgrade
  }
  return { kind: 'daily', days: 0, times: 0 };
}

export const LATEST_VERSION = MIGRATIONS[MIGRATIONS.length - 1]!.version;

export async function getSchemaVersion(db: SqlDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/**
 * Brings the schema up to `target`, one transaction per migration so a failure
 * leaves the database at the last good version. Returns the versions applied.
 */
export async function migrate(
  db: SqlDatabase,
  migrations: readonly Migration[] = MIGRATIONS,
  target: number = migrations[migrations.length - 1]?.version ?? 0,
): Promise<number[]> {
  await db.execAsync('PRAGMA foreign_keys = ON');
  const current = await getSchemaVersion(db);
  if (current > target) throw new DatabaseTooNewError(current, target);

  const applied: number[] = [];
  for (const m of [...migrations].sort((a, b) => a.version - b.version)) {
    if (m.version <= current || m.version > target) continue;
    try {
      await db.withTransactionAsync(async () => {
        await m.up(db);
        // PRAGMA does not accept bound parameters; version is a trusted integer
        await db.execAsync(`PRAGMA user_version = ${Math.trunc(m.version)}`);
      });
    } catch (e) {
      throw new MigrationError(m.version, e);
    }
    applied.push(m.version);
  }
  return applied;
}
