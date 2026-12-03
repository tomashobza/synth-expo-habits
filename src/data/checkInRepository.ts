import type { LocalDate } from '@/domain/date/localDate';
import type { CheckIn } from '@/domain/habit';

import type { SqlDatabase } from './database';

interface CheckInRow {
  habit_id: string;
  date: LocalDate;
  created_at: number;
}

const toCheckIn = (r: CheckInRow): CheckIn => ({ habitId: r.habit_id, date: r.date, createdAt: r.created_at });

export class CheckInRepository {
  constructor(private readonly db: SqlDatabase) {}

  async listAll(): Promise<CheckIn[]> {
    const rows = await this.db.getAllAsync<CheckInRow>(
      'SELECT habit_id, date, created_at FROM check_ins ORDER BY date, habit_id',
    );
    return rows.map(toCheckIn);
  }

  async listBetween(start: LocalDate, end: LocalDate): Promise<CheckIn[]> {
    const rows = await this.db.getAllAsync<CheckInRow>(
      'SELECT habit_id, date, created_at FROM check_ins WHERE date BETWEEN ? AND ? ORDER BY date, habit_id',
      start,
      end,
    );
    return rows.map(toCheckIn);
  }

  async listForHabit(habitId: string): Promise<CheckIn[]> {
    const rows = await this.db.getAllAsync<CheckInRow>(
      'SELECT habit_id, date, created_at FROM check_ins WHERE habit_id = ? ORDER BY date',
      habitId,
    );
    return rows.map(toCheckIn);
  }

  /** Inserts the check-in; returns false if it already existed. */
  async add(habitId: string, date: LocalDate, now: number): Promise<boolean> {
    const result = await this.db.runAsync(
      'INSERT OR IGNORE INTO check_ins (habit_id, date, created_at) VALUES (?, ?, ?)',
      habitId,
      date,
      now,
    );
    return result.changes > 0;
  }

  /** Removes the check-in; returns false if there was none. */
  async remove(habitId: string, date: LocalDate): Promise<boolean> {
    const result = await this.db.runAsync('DELETE FROM check_ins WHERE habit_id = ? AND date = ?', habitId, date);
    return result.changes > 0;
  }

  /** Flips the check-in and returns whether the habit is now done on `date`. */
  async toggle(habitId: string, date: LocalDate, now: number): Promise<boolean> {
    if (await this.remove(habitId, date)) return false;
    await this.add(habitId, date, now);
    return true;
  }

  async insertMany(checkIns: readonly CheckIn[]): Promise<number> {
    let inserted = 0;
    for (const c of checkIns) {
      const r = await this.db.runAsync(
        'INSERT OR IGNORE INTO check_ins (habit_id, date, created_at) VALUES (?, ?, ?)',
        c.habitId,
        c.date,
        c.createdAt,
      );
      inserted += r.changes;
    }
    return inserted;
  }

  async deleteAll(): Promise<void> {
    await this.db.runAsync('DELETE FROM check_ins');
  }
}
