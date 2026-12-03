import { isValidLocalDate, type LocalDate } from '@/domain/date/localDate';
import { isValidLocalTime } from '@/domain/date/timezone';
import { HABIT_COLORS, normalizeSchedule, type Habit, type HabitDraft, type Schedule } from '@/domain/habit';
import { createId } from '@/domain/id';

import { placeholders, type SqlDatabase, type SqlValue } from './database';
import { maskToWeekdays, weekdaysToMask } from './migrations';

interface HabitRow {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  schedule_kind: string;
  schedule_days: number;
  schedule_times: number;
  reminder_time: string | null;
  reminder_enabled: number;
  start_date: string;
  archived_at: number | null;
  sort_order: number;
  created_at: number;
  updated_at: number;
}

const COLUMNS =
  'id, name, description, color, icon, schedule_kind, schedule_days, schedule_times, reminder_time, reminder_enabled, start_date, archived_at, sort_order, created_at, updated_at';

export class HabitNotFoundError extends Error {
  constructor(readonly id: string) {
    super(`Habit ${id} not found`);
    this.name = 'HabitNotFoundError';
  }
}

function rowToSchedule(row: HabitRow): Schedule {
  if (row.schedule_kind === 'weekdays') {
    const days = maskToWeekdays(row.schedule_days);
    if (days.length > 0) return normalizeSchedule({ kind: 'weekdays', days });
  }
  if (row.schedule_kind === 'timesPerWeek' && row.schedule_times >= 1 && row.schedule_times <= 7) {
    return normalizeSchedule({ kind: 'timesPerWeek', times: row.schedule_times });
  }
  return { kind: 'daily' };
}

function rowToHabit(row: HabitRow): Habit {
  const color = HABIT_COLORS.find((c) => c === row.color) ?? 'blue';
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    color,
    icon: row.icon,
    schedule: rowToSchedule(row),
    reminder:
      row.reminder_time && isValidLocalTime(row.reminder_time)
        ? { time: row.reminder_time, enabled: row.reminder_enabled === 1 }
        : null,
    // note: rows are only written through this class, but imports of old exports may carry bad dates
    startDate: isValidLocalDate(row.start_date) ? row.start_date : ('1970-01-01' as LocalDate),
    archivedAt: row.archived_at,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function scheduleColumns(schedule: Schedule): [string, number, number] {
  switch (schedule.kind) {
    case 'daily':
      return ['daily', 0, 0];
    case 'weekdays':
      return ['weekdays', weekdaysToMask(schedule.days), 0];
    case 'timesPerWeek':
      return ['timesPerWeek', 0, schedule.times];
  }
}

function habitValues(h: Habit): SqlValue[] {
  return [
    h.id,
    h.name,
    h.description,
    h.color,
    h.icon,
    ...scheduleColumns(h.schedule),
    h.reminder?.time ?? null,
    h.reminder?.enabled ? 1 : 0,
    h.startDate,
    h.archivedAt,
    h.sortOrder,
    h.createdAt,
    h.updatedAt,
  ];
}

export class HabitRepository {
  constructor(private readonly db: SqlDatabase) {}

  async list(options: { includeArchived?: boolean } = {}): Promise<Habit[]> {
    const where = options.includeArchived ? '' : 'WHERE archived_at IS NULL';
    const rows = await this.db.getAllAsync<HabitRow>(
      `SELECT ${COLUMNS} FROM habits ${where} ORDER BY sort_order, created_at`,
    );
    return rows.map(rowToHabit);
  }

  async get(id: string): Promise<Habit | null> {
    const row = await this.db.getFirstAsync<HabitRow>(`SELECT ${COLUMNS} FROM habits WHERE id = ?`, id);
    return row ? rowToHabit(row) : null;
  }

  async create(draft: HabitDraft, now: number, id: string = createId(now)): Promise<Habit> {
    const max = await this.db.getFirstAsync<{ m: number | null }>('SELECT MAX(sort_order) AS m FROM habits');
    const habit: Habit = {
      ...draft,
      id,
      schedule: normalizeSchedule(draft.schedule),
      archivedAt: null,
      sortOrder: (max?.m ?? -1) + 1,
      createdAt: now,
      updatedAt: now,
    };
    await this.insert(habit);
    return habit;
  }

  async update(id: string, draft: HabitDraft, now: number): Promise<Habit> {
    const existing = await this.get(id);
    if (!existing) throw new HabitNotFoundError(id);
    const habit: Habit = { ...existing, ...draft, schedule: normalizeSchedule(draft.schedule), updatedAt: now };
    await this.upsert(habit);
    return habit;
  }

  async setArchived(id: string, archived: boolean, now: number): Promise<Habit> {
    const result = await this.db.runAsync(
      'UPDATE habits SET archived_at = ?, updated_at = ? WHERE id = ?',
      archived ? now : null,
      now,
      id,
    );
    if (result.changes === 0) throw new HabitNotFoundError(id);
    return (await this.get(id))!;
  }

  async delete(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM habits WHERE id = ?', id);
  }

  /** Persists a new order; ids not listed keep their relative order after the listed ones. */
  async reorder(ids: readonly string[], now: number): Promise<void> {
    await this.db.withTransactionAsync(async () => {
      for (const [index, id] of ids.entries()) {
        await this.db.runAsync('UPDATE habits SET sort_order = ?, updated_at = ? WHERE id = ?', index, now, id);
      }
      if (ids.length > 0) {
        await this.db.runAsync(
          `UPDATE habits SET sort_order = sort_order + ? WHERE id NOT IN ${placeholders(ids.length)}`,
          ids.length,
          ...ids,
        );
      }
    });
  }

  async insert(habit: Habit): Promise<void> {
    await this.db.runAsync(`INSERT INTO habits (${COLUMNS}) VALUES ${placeholders(15)}`, ...habitValues(habit));
  }

  async upsert(habit: Habit): Promise<void> {
    await this.db.runAsync(
      `INSERT INTO habits (${COLUMNS}) VALUES ${placeholders(15)}
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name, description = excluded.description, color = excluded.color, icon = excluded.icon,
         schedule_kind = excluded.schedule_kind, schedule_days = excluded.schedule_days,
         schedule_times = excluded.schedule_times, reminder_time = excluded.reminder_time,
         reminder_enabled = excluded.reminder_enabled, start_date = excluded.start_date,
         archived_at = excluded.archived_at, sort_order = excluded.sort_order,
         created_at = excluded.created_at, updated_at = excluded.updated_at`,
      ...habitValues(habit),
    );
  }

  async deleteAll(): Promise<void> {
    await this.db.runAsync('DELETE FROM habits');
  }
}
