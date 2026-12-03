import { z } from 'zod';

import { isValidLocalDate, WEEKDAYS, type LocalDate, type Weekday } from './date/localDate';
import { isValidLocalTime, type LocalTime } from './date/timezone';
import {
  HABIT_COLORS,
  NAME_MAX_LENGTH,
  DESCRIPTION_MAX_LENGTH,
  normalizeSchedule,
  type CheckIn,
  type Habit,
} from './habit';
import { DEFAULT_SETTINGS, type Settings } from './settings';

export const BACKUP_FORMAT = 'expo-habits-backup';
export const BACKUP_VERSION = 1;

const localDate = z
  .string()
  .refine(isValidLocalDate, 'Expected a YYYY-MM-DD date')
  .transform((s) => s as LocalDate);
const localTime = z
  .string()
  .refine(isValidLocalTime, 'Expected an HH:MM time')
  .transform((s) => s as LocalTime);
const weekday = z
  .number()
  .int()
  .refine((n) => WEEKDAYS.includes(n as Weekday), 'Expected a weekday 1-7')
  .transform((n) => n as Weekday);
const epochMs = z.number().int().nonnegative();

const scheduleSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('daily') }),
  z.object({ kind: z.literal('weekdays'), days: z.array(weekday).min(1).max(7) }),
  z.object({ kind: z.literal('timesPerWeek'), times: z.number().int().min(1).max(7) }),
]);

const habitSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  description: z.string().max(DESCRIPTION_MAX_LENGTH).default(''),
  color: z.enum(HABIT_COLORS),
  icon: z.string().max(8).default(''),
  schedule: scheduleSchema,
  reminder: z.object({ time: localTime, enabled: z.boolean() }).nullable().default(null),
  startDate: localDate,
  archivedAt: epochMs.nullable().default(null),
  sortOrder: z.number().int().default(0),
  createdAt: epochMs,
  updatedAt: epochMs,
});

const checkInSchema = z.object({
  habitId: z.string().min(1),
  date: localDate,
  createdAt: epochMs,
});

const settingsSchema = z
  .object({
    theme: z.enum(['system', 'light', 'dark']),
    language: z.enum(['system', 'en', 'cs']),
    weekStart: z.union([z.literal(1), z.literal(7)]),
    remindersEnabled: z.boolean(),
  })
  .partial();

export const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.iso.datetime(),
  habits: z.array(habitSchema),
  checkIns: z.array(checkInSchema),
  settings: settingsSchema.optional(),
});

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  habits: Habit[];
  checkIns: CheckIn[];
  settings: Settings;
}

export type BackupError =
  | { code: 'invalidJson' }
  | { code: 'wrongFormat' }
  | { code: 'unsupportedVersion'; version: unknown }
  | { code: 'invalidData'; issues: string[] };

export type ParseResult = { ok: true; backup: Backup; warnings: string[] } | { ok: false; error: BackupError };

export function createBackup(
  habits: readonly Habit[],
  checkIns: readonly CheckIn[],
  settings: Settings,
  now: Date,
): Backup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    habits: [...habits],
    checkIns: [...checkIns].sort((a, b) => a.habitId.localeCompare(b.habitId) || a.date.localeCompare(b.date)),
    settings,
  };
}

export function serializeBackup(backup: Backup): string {
  return JSON.stringify(backup, null, 2);
}

function formatIssue(issue: z.core.$ZodIssue): string {
  const path = issue.path.length > 0 ? issue.path.join('.') : '(root)';
  return `${path}: ${issue.message}`;
}

/**
 * Parses and validates an exported backup. Structural problems are errors;
 * recoverable inconsistencies (duplicate or orphaned check-ins) are dropped and
 * reported as warnings so a slightly damaged file can still be restored.
 */
export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: { code: 'invalidJson' } };
  }
  if (typeof raw !== 'object' || raw === null || (raw as { format?: unknown }).format !== BACKUP_FORMAT) {
    return { ok: false, error: { code: 'wrongFormat' } };
  }
  const version = (raw as { version?: unknown }).version;
  if (version !== BACKUP_VERSION) return { ok: false, error: { code: 'unsupportedVersion', version } };

  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: { code: 'invalidData', issues: parsed.error.issues.slice(0, 20).map(formatIssue) } };
  }

  const issues: string[] = [];
  const seen = new Set<string>();
  for (const h of parsed.data.habits) {
    if (seen.has(h.id)) issues.push(`habits: duplicate id "${h.id}"`);
    seen.add(h.id);
  }
  if (issues.length > 0) return { ok: false, error: { code: 'invalidData', issues } };

  const warnings: string[] = [];
  const unique = new Map<string, CheckIn>();
  let orphaned = 0;
  let duplicates = 0;
  for (const c of parsed.data.checkIns) {
    if (!seen.has(c.habitId)) {
      orphaned++;
      continue;
    }
    const key = `${c.habitId}|${c.date}`;
    if (unique.has(key)) duplicates++;
    else unique.set(key, c);
  }
  if (orphaned > 0) warnings.push(`orphanedCheckIns:${orphaned}`);
  if (duplicates > 0) warnings.push(`duplicateCheckIns:${duplicates}`);

  return {
    ok: true,
    warnings,
    backup: {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: parsed.data.exportedAt,
      habits: parsed.data.habits.map((h) => ({ ...h, schedule: normalizeSchedule(h.schedule) })),
      checkIns: [...unique.values()],
      settings: { ...DEFAULT_SETTINGS, ...parsed.data.settings },
    },
  };
}

export type ImportMode = 'merge' | 'replace';

export interface ImportPlan {
  mode: ImportMode;
  habits: Habit[];
  checkIns: CheckIn[];
  summary: { habitsAdded: number; habitsUpdated: number; habitsKept: number; checkIns: number };
}

/**
 * Decides what to write for an import. `replace` wipes local data first;
 * `merge` keeps local habits that are newer than the backup copy (by updatedAt)
 * and unions check-ins.
 */
export function planImport(
  existingHabits: readonly Habit[],
  existingCheckIns: readonly CheckIn[],
  backup: Backup,
  mode: ImportMode,
): ImportPlan {
  if (mode === 'replace') {
    return {
      mode,
      habits: backup.habits,
      checkIns: backup.checkIns,
      summary: { habitsAdded: backup.habits.length, habitsUpdated: 0, habitsKept: 0, checkIns: backup.checkIns.length },
    };
  }

  const local = new Map(existingHabits.map((h) => [h.id, h]));
  const habits: Habit[] = [];
  let habitsAdded = 0;
  let habitsUpdated = 0;
  let habitsKept = 0;
  for (const h of backup.habits) {
    const mine = local.get(h.id);
    if (!mine) {
      habitsAdded++;
      habits.push(h);
    } else if (h.updatedAt > mine.updatedAt) {
      habitsUpdated++;
      habits.push(h);
    } else {
      habitsKept++;
    }
  }

  const have = new Set(existingCheckIns.map((c) => `${c.habitId}|${c.date}`));
  const checkIns = backup.checkIns.filter((c) => !have.has(`${c.habitId}|${c.date}`));
  return { mode, habits, checkIns, summary: { habitsAdded, habitsUpdated, habitsKept, checkIns: checkIns.length } };
}
