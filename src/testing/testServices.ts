import { openRepositories, type Repositories } from '@/data';
import type { LocalDate } from '@/domain/date/localDate';
import { parseLocalTime, zonedToInstant } from '@/domain/date/timezone';
import type { HabitDraft } from '@/domain/habit';
import { createFakeScheduler, type FakeScheduler } from '@/features/reminders/fakeScheduler';
import { createAppStore, type AppServices, type AppStore, type Clock } from '@/state/appStore';

import { NodeSqliteDatabase } from './nodeSqlite';

export const TEST_ZONE = 'Europe/Prague';

export interface MutableClock extends Clock {
  set(date: LocalDate, time?: string): void;
}

/** A clock pinned to a wall-clock time in `TEST_ZONE`. */
export function fixedClock(date: LocalDate, time = '09:00'): MutableClock {
  let now = zonedToInstant(date, parseLocalTime(time), TEST_ZONE);
  return {
    now: () => now,
    timeZone: () => TEST_ZONE,
    set(d, t = '09:00') {
      now = zonedToInstant(d, parseLocalTime(t), TEST_ZONE);
    },
  };
}

export interface TestContext {
  db: NodeSqliteDatabase;
  repos: Repositories;
  scheduler: FakeScheduler;
  clock: MutableClock;
  services: AppServices;
  store: AppStore;
  errors: { error: unknown; context: string }[];
}

export async function createTestContext(
  options: { today?: LocalDate; languages?: string[]; permission?: FakeScheduler['permission'] } = {},
): Promise<TestContext> {
  const db = new NodeSqliteDatabase();
  const repos = await openRepositories(db);
  const scheduler = createFakeScheduler(options.permission ?? 'granted');
  const clock = fixedClock(options.today ?? ('2026-03-10' as LocalDate));
  const errors: TestContext['errors'] = [];
  const services: AppServices = {
    repos,
    scheduler,
    clock,
    deviceLanguages: () => options.languages ?? ['en-US'],
    onError: (error, context) => errors.push({ error, context }),
  };
  return { db, repos, scheduler, clock, services, store: createAppStore(services), errors };
}

export function habitDraft(overrides: Partial<HabitDraft> = {}): HabitDraft {
  return {
    name: 'Read',
    description: '',
    color: 'blue',
    icon: '📚',
    schedule: { kind: 'daily' },
    reminder: null,
    startDate: '2026-03-01' as LocalDate,
    ...overrides,
  };
}
