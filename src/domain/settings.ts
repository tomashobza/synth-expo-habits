export type ThemePreference = 'system' | 'light' | 'dark';
export type LanguagePreference = 'system' | 'en' | 'cs';

export interface Settings {
  theme: ThemePreference;
  language: LanguagePreference;
  /** ISO weekday the week starts on: Monday (1) or Sunday (7). */
  weekStart: 1 | 7;
  /** Global switch; per-habit reminders are only scheduled while this is on. */
  remindersEnabled: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  language: 'system',
  weekStart: 1,
  remindersEnabled: true,
};

const THEMES: readonly ThemePreference[] = ['system', 'light', 'dark'];
const LANGUAGES: readonly LanguagePreference[] = ['system', 'en', 'cs'];

/** Builds settings from stored key/value strings, ignoring unknown or corrupt values. */
export function settingsFromRecord(record: Readonly<Record<string, string>>): Settings {
  const s: Settings = { ...DEFAULT_SETTINGS };
  if (THEMES.includes(record.theme as ThemePreference)) s.theme = record.theme as ThemePreference;
  if (LANGUAGES.includes(record.language as LanguagePreference)) s.language = record.language as LanguagePreference;
  if (record.weekStart === '1' || record.weekStart === '7') s.weekStart = Number(record.weekStart) as 1 | 7;
  if (record.remindersEnabled === 'true' || record.remindersEnabled === 'false') {
    s.remindersEnabled = record.remindersEnabled === 'true';
  }
  return s;
}

export function settingsToRecord(settings: Settings): Record<keyof Settings, string> {
  return {
    theme: settings.theme,
    language: settings.language,
    weekStart: String(settings.weekStart),
    remindersEnabled: String(settings.remindersEnabled),
  };
}
