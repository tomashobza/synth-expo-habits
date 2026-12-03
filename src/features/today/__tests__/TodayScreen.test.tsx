import { screen, userEvent } from '@testing-library/react-native';

import type { LocalDate } from '@/domain/date/localDate';
import { createTestContext, habitDraft, type TestContext } from '@/testing/testServices';
import { renderAppRouter } from '@/testing/renderWithApp';
import { HabitFormScreen } from '@/features/habits/HabitFormScreen';

import { TodayScreen } from '../TodayScreen';

const d = (s: string) => s as LocalDate;
let ctx: TestContext;

beforeEach(async () => {
  // Tuesday 2026-03-10
  ctx = await createTestContext({ today: d('2026-03-10') });
});

const renderToday = () =>
  renderAppRouter(ctx, {
    index: TodayScreen,
    'habits/new': () => <HabitFormScreen />,
    'habits/[id]/index': () => null,
  });

describe('TodayScreen', () => {
  it('shows an empty state that leads to the new habit form', async () => {
    const user = userEvent.setup();
    const router = await renderToday();
    expect(screen.getByRole('heading', { name: 'No habits yet' })).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Create a habit' }));
    expect(router.getPathname()).toBe('/habits/new');
  });

  it('lists habits due today with progress and toggles check-ins', async () => {
    const user = userEvent.setup();
    await ctx.repos.habits.create(habitDraft({ name: 'Read' }), 1, 'read');
    await ctx.repos.habits.create(habitDraft({ name: 'Stretch', icon: '' }), 2, 'stretch');
    await ctx.repos.checkIns.add('read', d('2026-03-09'), 1);
    await renderToday();

    expect(screen.getByRole('heading', { name: 'Tuesday, March 10' })).toBeOnTheScreen();
    expect(screen.getByText('0 of 2 done')).toBeOnTheScreen();
    expect(screen.getByText('🔥 1 day')).toBeOnTheScreen();

    await user.press(screen.getByRole('checkbox', { name: 'Mark Read as done' }));
    expect(await screen.findByText('1 of 2 done')).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'Mark Read as not done' })).toBeChecked();
    expect(screen.getByText('🔥 2 days')).toBeOnTheScreen();
    expect(await ctx.repos.checkIns.listForHabit('read')).toHaveLength(2);

    await user.press(screen.getByRole('checkbox', { name: 'Mark Stretch as done' }));
    expect(await screen.findByText('All done for today. Nice work!')).toBeOnTheScreen();

    await user.press(screen.getByRole('checkbox', { name: 'Mark Read as not done' }));
    expect(await screen.findByText('1 of 2 done')).toBeOnTheScreen();
  });

  it('separates habits not scheduled today', async () => {
    // Tuesday is weekday 2; this habit is Mon/Wed only
    await ctx.repos.habits.create(habitDraft({ name: 'Gym', schedule: { kind: 'weekdays', days: [1, 3] } }), 1, 'gym');
    await renderToday();
    expect(screen.getByText('Nothing scheduled today.')).toBeOnTheScreen();
    expect(screen.getByRole('heading', { name: 'Not scheduled today' })).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'Mark Gym as done' })).toBeOnTheScreen();
  });

  it('shows weekly quota progress and moves met quotas out of the due list', async () => {
    const user = userEvent.setup();
    await ctx.repos.habits.create(habitDraft({ name: 'Run', schedule: { kind: 'timesPerWeek', times: 2 } }), 1, 'run');
    await ctx.repos.checkIns.add('run', d('2026-03-09'), 1);
    await renderToday();
    expect(screen.getByText('1/2 this week')).toBeOnTheScreen();
    await user.press(screen.getByRole('checkbox', { name: 'Mark Run as done' }));
    expect(await screen.findByText('2/2 this week · 🔥 1 week')).toBeOnTheScreen();
  });

  it('hides archived habits and habits that have not started', async () => {
    await ctx.repos.habits.create(habitDraft({ name: 'Old' }), 1, 'old');
    await ctx.repos.habits.setArchived('old', true, 2);
    await ctx.repos.habits.create(habitDraft({ name: 'Future', startDate: d('2026-04-01') }), 3, 'future');
    await ctx.repos.habits.create(habitDraft({ name: 'Now' }), 4, 'now');
    await renderToday();
    expect(screen.getByText('Now')).toBeOnTheScreen();
    expect(screen.queryByText('Old')).not.toBeOnTheScreen();
    expect(screen.queryByText('Future')).not.toBeOnTheScreen();
  });

  it('renders in Czech when the device language is Czech', async () => {
    ctx = await createTestContext({ today: d('2026-03-10'), languages: ['cs-CZ'] });
    await ctx.repos.habits.create(habitDraft({ name: 'Číst' }), 1, 'read');
    await renderToday();
    expect(screen.getByRole('heading', { name: 'úterý 10. března' })).toBeOnTheScreen();
    expect(screen.getByText('Splněno 0 z 1')).toBeOnTheScreen();
  });
});
