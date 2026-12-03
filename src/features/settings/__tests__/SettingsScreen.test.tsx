import { fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native';

import type { LocalDate } from '@/domain/date/localDate';
import { parseLocalTime } from '@/domain/date/timezone';
import { renderAppRouter } from '@/testing/renderWithApp';
import { createTestContext, habitDraft, type TestContext } from '@/testing/testServices';

import { SettingsScreen } from '../SettingsScreen';

let ctx: TestContext;

const open = () => renderAppRouter(ctx, { index: SettingsScreen, 'settings/backup': () => null });

beforeEach(async () => {
  ctx = await createTestContext({ today: '2026-03-10' as LocalDate });
});

describe('SettingsScreen', () => {
  it('persists theme and week start', async () => {
    const user = userEvent.setup();
    await open();
    await user.press(screen.getByRole('radio', { name: 'Dark' }));
    await user.press(screen.getByRole('radio', { name: 'Sunday' }));
    await waitFor(async () => expect(await ctx.repos.settings.load()).toMatchObject({ theme: 'dark', weekStart: 7 }));
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
  });

  it('switches the UI language immediately', async () => {
    const user = userEvent.setup();
    await open();
    await user.press(screen.getByRole('radio', { name: 'Čeština' }));
    expect(await screen.findByRole('heading', { name: 'Vzhled' })).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Tmavý' })).toBeOnTheScreen();
  });

  it('turning reminders off cancels scheduled notifications', async () => {
    await ctx.repos.habits.create(habitDraft({ reminder: { time: parseLocalTime('08:00'), enabled: true } }), 1, 'a');
    await open();
    await waitFor(() => expect(ctx.scheduler.scheduled.size).toBe(1));
    await fireEvent(screen.getByRole('switch', { name: 'Enable reminders' }), 'valueChange', false);
    await waitFor(() => expect(ctx.scheduler.scheduled.size).toBe(0));
    expect((await ctx.repos.settings.load()).remindersEnabled).toBe(false);
  });

  it('asks for notification permission and schedules once granted', async () => {
    ctx = await createTestContext({ today: '2026-03-10' as LocalDate, permission: 'undetermined' });
    await ctx.repos.habits.create(habitDraft({ reminder: { time: parseLocalTime('08:00'), enabled: true } }), 1, 'a');
    const user = userEvent.setup();
    await open();
    expect(await screen.findByText('Notifications have not been allowed yet.')).toBeOnTheScreen();
    expect(ctx.store.getState().reminders).toMatchObject({ blocked: true });
    await user.press(screen.getByRole('button', { name: 'Allow notifications' }));
    expect(await screen.findByText('Notifications are allowed.')).toBeOnTheScreen();
    expect(ctx.scheduler.scheduled.size).toBe(1);
  });

  it('explains when notifications are blocked', async () => {
    ctx = await createTestContext({ today: '2026-03-10' as LocalDate, permission: 'denied' });
    await open();
    expect(await screen.findByText('Notifications are blocked. Enable them in system settings.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Allow notifications' })).not.toBeOnTheScreen();
  });

  it('links to backup and restore', async () => {
    const user = userEvent.setup();
    const router = await open();
    await user.press(screen.getByRole('button', { name: 'Backup & restore' }));
    expect(router.getPathname()).toBe('/settings/backup');
  });
});
