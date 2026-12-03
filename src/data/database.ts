/** A bindable SQLite value; matches what expo-sqlite accepts positionally. */
export type SqlValue = string | number | null;

export interface SqlRunResult {
  lastInsertRowId: number;
  changes: number;
}

/**
 * The subset of expo-sqlite's `SQLiteDatabase` the repositories use. Keeping it
 * this small lets tests run the real SQL against Node's built-in SQLite.
 */
export interface SqlDatabase {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, ...params: SqlValue[]): Promise<SqlRunResult>;
  getAllAsync<T>(source: string, ...params: SqlValue[]): Promise<T[]>;
  getFirstAsync<T>(source: string, ...params: SqlValue[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export const DATABASE_NAME = 'habits.db';

/** Builds `(?, ?, ?)` for an IN clause; callers must not pass an empty list. */
export function placeholders(count: number): string {
  if (count <= 0) throw new RangeError('placeholders() needs at least one value');
  return `(${Array.from({ length: count }, () => '?').join(', ')})`;
}
