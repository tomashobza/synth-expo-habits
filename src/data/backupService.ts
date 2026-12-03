import { createBackup, planImport, type Backup, type ImportMode, type ImportPlan } from '@/domain/backup';

import type { CheckInRepository } from './checkInRepository';
import type { SqlDatabase } from './database';
import type { HabitRepository } from './habitRepository';
import type { SettingsRepository } from './settingsRepository';

export class BackupService {
  constructor(
    private readonly db: SqlDatabase,
    private readonly habits: HabitRepository,
    private readonly checkIns: CheckInRepository,
    private readonly settings: SettingsRepository,
  ) {}

  async export(now: Date): Promise<Backup> {
    const [habits, checkIns, settings] = await Promise.all([
      this.habits.list({ includeArchived: true }),
      this.checkIns.listAll(),
      this.settings.load(),
    ]);
    return createBackup(habits, checkIns, settings, now);
  }

  async preview(backup: Backup, mode: ImportMode): Promise<ImportPlan> {
    const [habits, checkIns] = await Promise.all([
      this.habits.list({ includeArchived: true }),
      this.checkIns.listAll(),
    ]);
    return planImport(habits, checkIns, backup, mode);
  }

  /** Applies an import atomically: either everything is written or nothing changes. */
  async import(backup: Backup, mode: ImportMode): Promise<ImportPlan> {
    let plan: ImportPlan | undefined;
    await this.db.withTransactionAsync(async () => {
      plan = await this.preview(backup, mode);
      if (mode === 'replace') {
        await this.checkIns.deleteAll();
        await this.habits.deleteAll();
        await this.settings.save(backup.settings);
      }
      for (const h of plan.habits) await this.habits.upsert(h);
      await this.checkIns.insertMany(plan.checkIns);
    });
    return plan!;
  }
}
