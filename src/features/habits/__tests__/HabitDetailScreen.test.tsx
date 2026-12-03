import { screen, userEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import type { LocalDate } from '@/domain/date/localDate';
import { parseLocalTime } from '@/domain/date/timezone';
import { renderAppRouter } from '@/testing/renderWithApp';
import { createTestContext, habitDraft, type TestContext } from '@/testing/testServices';

import { HabitDetailScreen } from '../HabitDetailScreen';

const d = (s: string) => s as LocalDate;
let ctx: TestContext;

function Home() {
  return null;
}
function DetailRoute() {
  return <HabitDetailScreen habitId="read" />;
}

const open = () =>
  renderAppRouter(ctx, { index: Home, 'habits/[id]/index': DetailRoute, 'habits/[id]/edit': Home }, '/habits/read');

beforeEach(async () => {
  ctx = await createTestContext({ today: d('2026-03-10') });
  await ctx.repos.habits.create(
    habitDraft({
      name: 'Read',
      startDate: d('2026-03-01'),
      reminder: { time: parseLocalTime('20:00'), enabled: true },
    }),
    1,
    'read',
  );
  for (const day of ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-07', '2026-03-08', '2026-03-09']) {
    await ctx.repos.checkIns.add('read', d(day), 1);
  }
});

describe('HabitDetailScreen', () => {
  it('shows streaks, completion rate, totals and the reminder', async () => {
    await open();
    expect(screen.getByRole('heading', { name: '📚 Read' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Current streak: 3 days')).toBeOnTheScreen();
    expect(screen.getByLabelText('Longest streak: 3 days')).toBeOnTheScreen();
    // 6 of 9 elapsed days (today is unfinished and not counted)
    expect(screen.getByLabelText('Last 30 days: 67%')).toBeOnTheScreen();
    expect(screen.getByLabelText('Total check-ins: 6')).toBeOnTheScreen();
    expect(screen.getByText(/Reminder at 20:00 · Next: Tue,? 20:00/)).toBeOnTheScreen();
  });

  it('backfills a missed day from the calendar and updates the streak', async () => {
    const user = userEvent.setup();
    await open();
    await user.press(screen.getByRole('checkbox', { name: 'Mar 6, 2026, not done' }));
    expect(await screen.findByLabelText('Current streak: 4 days')).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'Mar 6, 2026, done' })).toBeChecked();
    expect(await ctx.repos.checkIns.listForHabit('read')).toHaveLength(7);
  });

  it('refuses future and pre-start check-ins with an explanation', async () => {
    const user = userEvent.setup();
    await open();
    await user.press(screen.getByRole('checkbox', { name: 'Mar 11, 2026, not done' }));
    expect(await screen.findByText('You cannot check in for a future day.')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByRole('heading', { name: 'February 2026' })).toBeOnTheScreen();
    await user.press(screen.getByRole('checkbox', { name: 'Feb 27, 2026, not done' }));
    expect(await screen.findByText('That day is before the habit started.')).toBeOnTheScreen();
  });

  it('does not navigate past the current month', async () => {
    await open();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
  });

  it('archives and restores, cancelling and rescheduling the reminder', async () => {
    const user = userEvent.setup();
    await open();
    await waitFor(() => expect(ctx.scheduler.scheduled.size).toBe(1));

    await user.press(screen.getByRole('button', { name: 'Archive' }));
    expect(await screen.findByText('Archived — check-ins are read-only.')).toBeOnTheScreen();
    expect(ctx.scheduler.scheduled.size).toBe(0);
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeOnTheScreen();

    await user.press(screen.getByRole('checkbox', { name: 'Mar 4, 2026, not done' }));
    expect(await screen.findByText('Restore the habit to change check-ins.')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Restore' }));
    await waitFor(() => expect(ctx.scheduler.scheduled.size).toBe(1));
  });

  it('deletes after confirmation', async () => {
    const user = userEvent.setup();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    const router = await open();
    await user.press(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(router.getPathname()).toBe('/'));
    expect(alert).toHaveBeenCalledWith(
      'Delete habit?',
      expect.stringContaining('"Read"'),
      expect.any(Array),
      expect.any(Object),
    );
    expect(await ctx.repos.habits.get('read')).toBeNull();
    alert.mockRestore();
  });

  it('keeps the habit when deletion is cancelled', async () => {
    const user = userEvent.setup();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.style === 'cancel')?.onPress?.();
    });
    await open();
    await user.press(screen.getByRole('button', { name: 'Delete' }));
    expect(await ctx.repos.habits.get('read')).not.toBeNull();
    alert.mockRestore();
  });

  it('navigates to the edit screen', async () => {
    const user = userEvent.setup();
    const router = await open();
    await user.press(screen.getByRole('button', { name: 'Edit' }));
    expect(router.getPathname()).toBe('/habits/read/edit');
  });
});
