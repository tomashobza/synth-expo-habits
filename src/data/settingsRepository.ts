import { settingsFromRecord, settingsToRecord, type Settings } from '@/domain/settings';

import type { SqlDatabase } from './database';

export class SettingsRepository {
  constructor(private readonly db: SqlDatabase) {}

  async load(): Promise<Settings> {
    const rows = await this.db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
    return settingsFromRecord(Object.fromEntries(rows.map((r) => [r.key, r.value])));
  }

  async save(settings: Settings): Promise<void> {
    // note: no transaction here so callers (e.g. backup import) can include this in theirs
    for (const [key, value] of Object.entries(settingsToRecord(settings))) {
      await this.db.runAsync(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        key,
        value,
      );
    }
  }
}
