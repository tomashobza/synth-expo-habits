import { cs } from './cs';
import { en, type Message, type MessageKey, type Messages } from './en';

export type Locale = 'en' | 'cs';
export const LOCALES: readonly Locale[] = ['en', 'cs'];

const CATALOGS: Record<Locale, Messages> = { en, cs };

export type Params = Record<string, string | number>;
export type Translate = (key: MessageKey, params?: Params) => string;

/** Picks the first supported language from the device's preference list. */
export function resolveLocale(preference: 'system' | Locale, deviceLanguages: readonly (string | null)[]): Locale {
  if (preference !== 'system') return preference;
  for (const tag of deviceLanguages) {
    const lang = tag?.toLowerCase().split(/[-_]/)[0];
    const match = LOCALES.find((l) => l === lang);
    if (match) return match;
  }
  return 'en';
}

function interpolate(template: string, params: Params | undefined, locale: Locale): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = params?.[name];
    if (value === undefined) return whole;
    return typeof value === 'number' ? value.toLocaleString(locale) : value;
  });
}

type PluralCategory = 'one' | 'few' | 'many' | 'other';

// note: hand-written CLDR rules because Hermes does not ship Intl.PluralRules on every platform
export function pluralCategory(locale: Locale, n: number): PluralCategory {
  if (locale === 'cs') {
    if (!Number.isInteger(n)) return 'many';
    if (n === 1) return 'one';
    if (n >= 2 && n <= 4) return 'few';
    return 'other';
  }
  return n === 1 ? 'one' : 'other';
}

function pick(message: Message, locale: Locale, count: number | undefined): string {
  if (typeof message === 'string') return message;
  return message[pluralCategory(locale, count ?? 0)] ?? message.other;
}

export function translate(locale: Locale, key: MessageKey, params?: Params): string {
  // note: fall back to English so a missing translation shows text, not a key
  const message = CATALOGS[locale][key] ?? en[key];
  const count = typeof params?.count === 'number' ? params.count : undefined;
  return interpolate(pick(message, locale, count), params, locale);
}

export function createTranslator(locale: Locale): Translate {
  return (key, params) => translate(locale, key, params);
}

export type { MessageKey };
