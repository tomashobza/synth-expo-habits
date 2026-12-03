import { fireEvent, screen, userEvent, waitFor } from '@testing-library/react-native';

import type { LocalDate } from '@/domain/date/localDate';
import { renderAppRouter } from '@/testing/renderWithApp';
import { createTestContext, habitDraft, type TestContext } from '@/testing/testServices';

import { HabitFormScreen } from '../HabitFormScreen';

const d = (s: string) => s as LocalDate;
let ctx: TestContext;

function Home() {
  return null;
}
function EditRoute() {
  return <HabitFormScreen habitId="read" />;
}

beforeEach(async () => {
  ctx = await createTestContext({ today: d('2026-03-10') });
});

const openNew = () => renderAppRouter(ctx, { index: Home, 'habits/new': () => <HabitFormScreen /> }, '/habits/new');

describe('HabitFormScreen (create)', () => {
  it('validates required fields and formats', async () => {
    const user = userEvent.setup();
    await openNew();
    await user.clear(screen.getByLabelText('Start date'));
    await user.type(screen.getByLabelText('Start date'), '2026-02-30');
    await user.press(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Give the habit a name.')).toBeOnTheScreen();
    expect(screen.getByText('Enter a date like 2026-01-31.')).toBeOnTheScreen();
    expect(await ctx.repos.habits.list()).toEqual([]);
  });

  it('requires at least one weekday for a specific-days schedule', async () => {
    const user = userEvent.setup();
    await openNew();
    await user.type(screen.getByLabelText('Name'), 'Gym');
    await user.press(screen.getByRole('radio', { name: 'Specific days' }));
    for (const day of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])
      await user.press(screen.getByRole('checkbox', { name: day }));
    await user.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Pick at least one day.')).toBeOnTheScreen();
  });

  it('creates a weekday habit with a reminder and schedules notifications', async () => {
    const user = userEvent.setup();
    const router = await openNew();
    await user.type(screen.getByLabelText('Name'), '  Gym  ');
    await user.press(screen.getByRole('radio', { name: '🏃' }));
    await user.press(screen.getByRole('radio', { name: 'green' }));
    await user.press(screen.getByRole('radio', { name: 'Specific days' }));
    // defaults to Mon–Fri; reduce to Mon, Wed, Fri
    await user.press(screen.getByRole('checkbox', { name: 'Tue' }));
    await user.press(screen.getByRole('checkbox', { name: 'Thu' }));
    // note: userEvent.press does not drive RN's Switch; it only emits valueChange
    await fireEvent(screen.getByRole('switch', { name: 'Reminder' }), 'valueChange', true);
    await user.clear(screen.getByLabelText('Reminder time'));
    await user.type(screen.getByLabelText('Reminder time'), '18:45');
    await user.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(router.getPathname()).toBe('/'));
    const [habit] = await ctx.repos.habits.list();
    expect(habit).toMatchObject({
      name: 'Gym',
      icon: '🏃',
      color: 'green',
      schedule: { kind: 'weekdays', days: [1, 3, 5] },
      reminder: { time: '18:45', enabled: true },
      startDate: '2026-03-10',
    });
    expect([...ctx.scheduler.scheduled.keys()].sort()).toEqual(
      [`habit-${habit!.id}-w1`, `habit-${habit!.id}-w3`, `habit-${habit!.id}-w5`].sort(),
    );
  });

  it('creates an N-times-per-week habit using the stepper', async () => {
    const user = userEvent.setup();
    const router = await openNew();
    await user.type(screen.getByLabelText('Name'), 'Swim');
    await user.press(screen.getByRole('radio', { name: 'Times per week' }));
    await user.press(screen.getByRole('button', { name: 'Increase' }));
    await user.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(router.getPathname()).toBe('/'));
    expect((await ctx.repos.habits.list())[0]!.schedule).toEqual({ kind: 'timesPerWeek', times: 4 });
  });

  it('rejects an invalid reminder time only when the reminder is on', async () => {
    const user = userEvent.setup();
    await openNew();
    await user.type(screen.getByLabelText('Name'), 'Walk');
    // note: userEvent.press does not drive RN's Switch; it only emits valueChange
    await fireEvent(screen.getByRole('switch', { name: 'Reminder' }), 'valueChange', true);
    await user.clear(screen.getByLabelText('Reminder time'));
    await user.type(screen.getByLabelText('Reminder time'), '7pm');
    await user.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a time like 07:30.')).toBeOnTheScreen();
  });
});

describe('HabitFormScreen (edit)', () => {
  it('prefills and updates an existing habit', async () => {
    const user = userEvent.setup();
    await ctx.repos.habits.create(
      habitDraft({ name: 'Read', schedule: { kind: 'timesPerWeek', times: 2 } }),
      1,
      'read',
    );
    const router = await renderAppRouter(ctx, { index: Home, 'habits/[id]/edit': EditRoute }, '/habits/read/edit');

    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Read');
    expect(screen.getByRole('radio', { name: 'Times per week' })).toBeChecked();
    await user.clear(screen.getByLabelText('Name'));
    await user.type(screen.getByLabelText('Name'), 'Read more');
    await user.press(screen.getByRole('radio', { name: 'Every day' }));
    await user.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(router.getPathname()).toBe('/'));

    expect(await ctx.repos.habits.get('read')).toMatchObject({ name: 'Read more', schedule: { kind: 'daily' } });
  });

  it('shows a not-found message for unknown habits', async () => {
    await renderAppRouter(ctx, { index: Home, 'habits/[id]/edit': EditRoute }, '/habits/read/edit');
    expect(screen.getByText('This habit no longer exists.')).toBeOnTheScreen();
  });
});
