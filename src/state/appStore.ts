import { createStore, type StoreApi } from 'zustand/vanilla';

import type { Repositories } from '@/data';
import type { Backup, ImportMode, ImportPlan } from '@/domain/backup';
import { checkInRejection, type CheckInRejection } from '@/domain/checkins';
import type { LocalDate } from '@/domain/date/localDate';
import { localDateOf } from '@/domain/date/timezone';
import { sortHabits, type CheckIn, type Habit, type HabitDraft } from '@/domain/habit';
import { DEFAULT_SETTINGS, type Settings } from '@/domain/settings';
import type { ReminderScheduler } from '@/features/reminders/scheduler';
import { syncReminders, type SyncResult } from '@/features/reminders/syncReminders';
import { resolveLocale, translate, type Locale } from '@/i18n/translate';

export interface Clock {
  now(): number;
  timeZone(): string;
}

export interface AppServices {
  repos: Repositories;
  scheduler: ReminderScheduler;
  clock: Clock;
  deviceLanguages(): readonly (string | null)[];
  onError?(error: unknown, context: string): void;
}

export interface AppState {
  status: 'loading' | 'ready' | 'error';
  error: unknown;
  habits: Habit[];
  checkIns: CheckIn[];
  settings: Settings;
  reminders: SyncResult | null;

  load(): Promise<void>;
  createHabit(draft: HabitDraft): Promise<Habit>;
  updateHabit(id: string, draft: HabitDraft): Promise<Habit>;
  setArchived(id: string, archived: boolean): Promise<void>;
  deleteHabit(id: string): Promise<void>;
  moveHabit(id: string, direction: -1 | 1): Promise<void>;
  /** Toggles the check-in, or returns why it is not allowed. */
  toggleCheckIn(habitId: string, date: LocalDate): Promise<CheckInRejection | null>;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  importBackup(backup: Backup, mode: ImportMode): Promise<ImportPlan>;
  syncReminders(): Promise<SyncResult>;
}

export type AppStore = StoreApi<AppState>;

export function today(clock: Clock): LocalDate {
  return localDateOf(clock.now(), clock.timeZone());
}

export function localeOf(settings: Settings, services: Pick<AppServices, 'deviceLanguages'>): Locale {
  return resolveLocale(settings.language, services.deviceLanguages());
}

export function createAppStore(services: AppServices): AppStore {
  const { repos, clock } = services;

  return createStore<AppState>()((set, get) => {
    const refreshHabits = async () => {
      set({ habits: await repos.habits.list({ includeArchived: true }) });
    };

    // note: reminder failures must never fail the user's edit; they are reported and retried on next change
    const resync = async () => {
      try {
        await get().syncReminders();
      } catch (e) {
        services.onError?.(e, 'syncReminders');
      }
    };

    return {
      status: 'loading',
      error: null,
      habits: [],
      checkIns: [],
      settings: DEFAULT_SETTINGS,
      reminders: null,

      async load() {
        set({ status: 'loading', error: null });
        try {
          const [habits, checkIns, settings] = await Promise.all([
            repos.habits.list({ includeArchived: true }),
            repos.checkIns.listAll(),
            repos.settings.load(),
          ]);
          set({ status: 'ready', habits, checkIns, settings });
        } catch (error) {
          set({ status: 'error', error });
          return;
        }
        await resync();
      },

      async createHabit(draft) {
        const habit = await repos.habits.create(draft, clock.now());
        await refreshHabits();
        await resync();
        return habit;
      },

      async updateHabit(id, draft) {
        const habit = await repos.habits.update(id, draft, clock.now());
        await refreshHabits();
        await resync();
        return habit;
      },

      async setArchived(id, archived) {
        await repos.habits.setArchived(id, archived, clock.now());
        await refreshHabits();
        await resync();
      },

      async deleteHabit(id) {
        await repos.habits.delete(id);
        set((s) => ({
          habits: s.habits.filter((h) => h.id !== id),
          checkIns: s.checkIns.filter((c) => c.habitId !== id),
        }));
        await resync();
      },

      async moveHabit(id, direction) {
        const active = sortHabits(get().habits.filter((h) => h.archivedAt === null));
        const from = active.findIndex((h) => h.id === id);
        const to = from + direction;
        if (from < 0 || to < 0 || to >= active.length) return;
        const ids = active.map((h) => h.id);
        [ids[from], ids[to]] = [ids[to]!, ids[from]!];
        await repos.habits.reorder(ids, clock.now());
        await refreshHabits();
      },

      async toggleCheckIn(habitId, date) {
        const habit = get().habits.find((h) => h.id === habitId);
        if (!habit) return 'archived';
        const rejection = checkInRejection(habit, date, today(clock));
        if (rejection) return rejection;
        const now = clock.now();
        const done = await repos.checkIns.toggle(habitId, date, now);
        set((s) => ({
          checkIns: done
            ? [...s.checkIns, { habitId, date, createdAt: now }]
            : s.checkIns.filter((c) => !(c.habitId === habitId && c.date === date)),
        }));
        return null;
      },

      async updateSettings(patch) {
        const settings = { ...get().settings, ...patch };
        await repos.settings.save(settings);
        set({ settings });
        if ('remindersEnabled' in patch || 'language' in patch) await resync();
      },

      async importBackup(backup, mode) {
        const plan = await repos.backup.import(backup, mode);
        const [habits, checkIns, settings] = await Promise.all([
          repos.habits.list({ includeArchived: true }),
          repos.checkIns.listAll(),
          repos.settings.load(),
        ]);
        set({ habits, checkIns, settings });
        await resync();
        return plan;
      },

      async syncReminders() {
        const { habits, settings } = get();
        const locale = localeOf(settings, services);
        const result = await syncReminders(services.scheduler, habits, {
          enabled: settings.remindersEnabled,
          body: () => translate(locale, 'notification.body'),
        });
        set({ reminders: result });
        return result;
      },
    };
  });
}
