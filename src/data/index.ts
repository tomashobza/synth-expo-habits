import { BackupService } from './backupService';
import { CheckInRepository } from './checkInRepository';
import type { SqlDatabase } from './database';
import { HabitRepository } from './habitRepository';
import { migrate } from './migrations';
import { SettingsRepository } from './settingsRepository';

export interface Repositories {
  habits: HabitRepository;
  checkIns: CheckInRepository;
  settings: SettingsRepository;
  backup: BackupService;
}

export function createRepositories(db: SqlDatabase): Repositories {
  const habits = new HabitRepository(db);
  const checkIns = new CheckInRepository(db);
  const settings = new SettingsRepository(db);
  return { habits, checkIns, settings, backup: new BackupService(db, habits, checkIns, settings) };
}

/** Migrates the database and returns repositories bound to it. */
export async function openRepositories(db: SqlDatabase): Promise<Repositories> {
  await migrate(db);
  return createRepositories(db);
}

export type { SqlDatabase } from './database';
export { DATABASE_NAME } from './database';
export { HabitNotFoundError } from './habitRepository';
export { DatabaseTooNewError, MigrationError } from './migrations';
