import { getCalendars, getLocales } from 'expo-localization';
import { openDatabaseAsync } from 'expo-sqlite';
import { Platform } from 'react-native';

import { DATABASE_NAME, openRepositories } from '@/data';
import { deviceTimeZone, isValidTimeZone } from '@/domain/date/timezone';
import { configureNotificationHandler, createExpoScheduler } from '@/features/reminders/expoScheduler';

import type { AppServices, Clock } from './appStore';

export const systemClock: Clock = {
  now: () => Date.now(),
  timeZone() {
    const zone = getCalendars()[0]?.timeZone;
    return zone && isValidTimeZone(zone) ? zone : deviceTimeZone();
  },
};

/** Opens the on-device database and wires the production services. */
export async function openAppServices(): Promise<AppServices> {
  const db = await openDatabaseAsync(DATABASE_NAME);
  // note: WAL is not supported by the wasm build used on web
  if (Platform.OS !== 'web') await db.execAsync('PRAGMA journal_mode = WAL');
  const repos = await openRepositories(db);
  configureNotificationHandler();
  return {
    repos,
    scheduler: createExpoScheduler(),
    clock: systemClock,
    deviceLanguages: () => getLocales().map((l) => l.languageTag),
    onError: (error, context) => console.error(`[${context}]`, error),
  };
}
