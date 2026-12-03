import { fireEvent, screen, userEvent, within } from '@testing-library/react-native';

import type { LocalDate } from '@/domain/date/localDate';
import { renderAppRouter } from '@/testing/renderWithApp';
import { createTestContext, habitDraft, type TestContext } from '@/testing/testServices';

import { HabitListScreen } from '../HabitListScreen';

let ctx: TestContext;

beforeEach(async () => {
  ctx = await createTestContext({ today: '2026-03-10' as LocalDate });
  await ctx.repos.habits.create(habitDraft({ name: 'A' }), 1, 'a');
  await ctx.repos.habits.create(habitDraft({ name: 'B', schedule: { kind: 'weekdays', days: [1, 3, 5] } }), 2, 'b');
  await ctx.repos.habits.create(habitDraft({ name: 'C', schedule: { kind: 'timesPerWeek', times: 3 } }), 3, 'c');
});

const open = () =>
  renderAppRouter(ctx, { index: HabitListScreen, 'habits/[id]/index': () => null, 'habits/new': () => null });

const names = () =>
  screen.getAllByRole('link').map((el) => (el.props['aria-label'] ?? el.props.accessibilityLabel) as string);

describe('HabitListScreen', () => {
  it('lists active habits with schedule summaries', async () => {
    await open();
    expect(names()).toEqual(['A', 'B', 'C']);
    expect(screen.getByText('Every day')).toBeOnTheScreen();
    expect(screen.getByText('Every Mon, Wed, and Fri')).toBeOnTheScreen();
    expect(screen.getByText('3× a week')).toBeOnTheScreen();
  });

  it('reorders habits and persists the order', async () => {
    const user = userEvent.setup();
    await open();
    expect(screen.getByRole('button', { name: 'Move A up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move C down' })).toBeDisabled();
    await user.press(screen.getByRole('button', { name: 'Move C up' }));
    await screen.findByRole('button', { name: 'Move C up' });
    expect(names()).toEqual(['A', 'C', 'B']);
    expect((await ctx.repos.habits.list()).map((h) => h.id)).toEqual(['a', 'c', 'b']);
  });

  it('shows archived habits on demand and restores them', async () => {
    const user = userEvent.setup();
    await ctx.repos.habits.setArchived('b', true, 10);
    await open();
    expect(names()).toEqual(['A', 'C']);
    await fireEvent(screen.getByRole('switch', { name: 'Show archived' }), 'valueChange', true);
    expect(screen.getByRole('heading', { name: 'Archived' })).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Restore B' }));
    expect(await screen.findByText('No archived habits.')).toBeOnTheScreen();
    expect(names()).toEqual(['A', 'B', 'C']);
  });

  it('opens the detail screen', async () => {
    const user = userEvent.setup();
    const router = await open();
    await user.press(screen.getByRole('link', { name: 'B' }));
    expect(router.getPathname()).toBe('/habits/b');
  });

  it('shows an empty state with no active habits', async () => {
    for (const id of ['a', 'b', 'c']) await ctx.repos.habits.delete(id);
    await open();
    const empty = screen.getByRole('heading', { name: 'You have no active habits.' });
    expect(empty).toBeOnTheScreen();
    expect(within(screen.root!).getByRole('button', { name: 'Create a habit' })).toBeOnTheScreen();
  });
});
