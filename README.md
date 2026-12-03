# Habits (expo-habits)

A local-first habit tracker for iOS, Android and web, built with Expo SDK 58, React Native 0.88,
TypeScript (strict) and expo-router.

- Habits with three schedule types: **every day**, **specific weekdays**, or **N times per week**
- One-tap check-ins for today, backfilling past days from a month calendar
- Current and longest streaks, 30-day completion rate and a per-weekday breakdown
- A 26-week calendar heatmap across all habits or a single habit
- Reminders via local notifications (`expo-notifications`), kept in sync with habit changes
- Archive / restore / delete, manual ordering
- Light / dark / system theme, English and Czech, Monday or Sunday week start
- JSON backup export and import (merge or replace) with schema validation
- All data is stored on the device in SQLite (`expo-sqlite`); no accounts, no network

## Architecture

```
app/                      expo-router routes (thin wrappers around feature screens)
  _layout.tsx             root stack + AppProviders (DB bootstrap, theme, i18n)
  (tabs)/                 Today, Habits, Calendar, Settings tabs
  habits/new.tsx, habits/[id]/index.tsx, habits/[id]/edit.tsx, settings/backup.tsx
src/domain/               pure TypeScript, no React or Expo imports; heavily unit tested
  date/localDate.ts       civil dates (YYYY-MM-DD) via epoch-day arithmetic, immune to DST
  date/timezone.ts        instant <-> local date/time in an IANA zone, DST gap/overlap rules
  habit.ts, schedule.ts   habit model, validation, which days are due, weekly quotas
  streaks.ts, stats.ts    streaks (days or weeks), completion rates, weekday breakdown
  heatmap.ts              heatmap and month grids
  reminders.ts            notification plans per habit and a minimal diff against the OS
  backup.ts               zod schema for the export format, parse + import planning
src/data/                 SQLite repositories behind a small `SqlDatabase` interface
  migrations.ts           PRAGMA user_version based migrations (one transaction each)
  habitRepository.ts, checkInRepository.ts, settingsRepository.ts, backupService.ts
src/state/                zustand store (vanilla store + React context), app bootstrap
src/features/*            screens and feature logic: today, habits, calendar, settings,
                          backup (file IO behind `BackupFiles`), reminders (scheduler
                          interface, expo-notifications implementation, in-memory fake)
src/components/           shared UI building blocks (buttons, fields, pickers, calendars)
src/i18n/                 typed message catalogs (en, cs), plurals, Intl-based formatting
src/theme/                light/dark palettes and ThemeProvider
src/testing/              test helpers: Node SQLite adapter, fake clock/services, renderers
__mocks__/expo-sqlite.ts  jest mock backed by node:sqlite (real SQL in tests)
```

Key decisions:

- **Dates.** A check-in belongs to a calendar day in the user's zone and is stored as
  `YYYY-MM-DD`. Day arithmetic never uses local-time `Date`, so DST days (23/25 h) cannot
  shift or duplicate days. Instants are converted to local days with `Intl` at the edges
  (`localDateOf`, `zonedToInstant`).
- **Streak rules.** An unfinished today never breaks a streak. Check-ins on unscheduled days
  do not count for weekday habits. "N per week" habits have week streaks; partial weeks
  (habit created mid-week) get a prorated quota.
- **Persistence.** Repositories depend only on the `SqlDatabase` interface, which
  `expo-sqlite`'s `SQLiteDatabase` satisfies. Tests run the same SQL on Node's built-in
  `node:sqlite`.
- **Reminders.** `ReminderScheduler` hides `expo-notifications`. `syncReminders` computes the
  desired set from habits and only cancels/schedules what changed (by signature). On web
  scheduling is unsupported and the UI says so.
- **Backups** are versioned (`format`, `version`). Import validates with zod, drops orphaned
  or duplicate check-ins with warnings, and writes in a single transaction.

## Development

Requirements: Node 26 (see `.nvmrc`), npm 11 (`packageManager` in `package.json`).
No external services are needed: no database server, no Docker, no accounts. Everything
runs locally; tests use an in-memory SQLite and a fake notification scheduler.

| Task              | Command                    | Notes                                                                                                                                                                  |
| ----------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Setup             | `npm ci`                   |                                                                                                                                                                        |
| Lint              | `npm run lint`             | `expo lint` (eslint-config-expo flat config + prettier compat), zero warnings allowed                                                                                  |
| Format check      | `npm run format:check`     | Prettier                                                                                                                                                               |
| Typecheck         | `npm run typecheck`        | `tsc --noEmit`, strict                                                                                                                                                 |
| Unit tests        | `npm run test:unit`        | pure domain, i18n, reminder sync, models (`jest-expo/node`)                                                                                                            |
| Integration tests | `npm run test:integration` | migrations, repositories, store against real SQLite (`node:sqlite`)                                                                                                    |
| UI tests          | `npm run test:ui`          | components and screens with `@testing-library/react-native` + expo-router testing library (`jest-expo/ios`)                                                            |
| All tests         | `npm test`                 | runs the three jest projects                                                                                                                                           |
| E2E               | —                          | none: device E2E (Maestro/Detox) needs native builds, which are out of scope                                                                                           |
| Dependency check  | `npm run doctor`           | `npx expo-doctor`; **needs network** (downloads expo-doctor, queries the Expo API). Do not use `npm run -s`: silent log level hides the `npm explain` output it parses |
| Build (web)       | `npm run build:web`        | `expo export --platform web` → `dist/web`                                                                                                                              |
| Build (android)   | `npm run build:android`    | `expo export --platform android` → `dist/android` (Hermes JS bundle only)                                                                                              |
| Build (both)      | `npm run build`            |                                                                                                                                                                        |

Running the app:

```sh
npm start          # Metro on port 8081; press i / a / w
npm run web        # web on http://localhost:8081
```

The web build needs cross-origin isolation for expo-sqlite (`SharedArrayBuffer`). The dev
server sets the headers (see `metro.config.js`); when hosting `dist/web` yourself, serve it
with `Cross-Origin-Embedder-Policy: credentialless` and `Cross-Origin-Opener-Policy: same-origin`.

Native builds (`expo run:ios|android`, EAS) are not part of this repo's checks; `android/` and
`ios/` are generated by continuous native generation and ignored by git.

## License

MIT
