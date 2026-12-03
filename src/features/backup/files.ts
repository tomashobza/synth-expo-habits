/** Platform file IO for backups, behind an interface so screens can be tested without native modules. */
export interface BackupFiles {
  /** Hands the JSON to the user (share sheet or browser download). */
  save(fileName: string, json: string): Promise<void>;
  /** Lets the user pick a file; resolves to its text, or null if cancelled. */
  pick(): Promise<string | null>;
}

export function backupFileName(now: Date): string {
  return `habits-backup-${now.toISOString().slice(0, 10)}.json`;
}
