import { screen, userEvent } from '@testing-library/react-native';

import type { LocalDate } from '@/domain/date/localDate';
import { renderWithApp } from '@/testing/renderWithApp';
import { createTestContext, habitDraft, type TestContext } from '@/testing/testServices';

import { CalendarScreen } from '../CalendarScreen';

const d = (s: string) => s as LocalDate;
let ctx: TestContext;

beforeEach(async () => {
  ctx = await createTestContext({ today: d('2026-03-10') });
});

describe('CalendarScreen', () => {
  it('shows an empty state without habits', async () => {
    await renderWithApp(ctx, <CalendarScreen />);
    expect(screen.getByRole('heading', { name: 'Create a habit to see your calendar.' })).toBeOnTheScreen();
  });

  describe('with habits', () => {
    beforeEach(async () => {
      await ctx.repos.habits.create(habitDraft({ name: 'Read', startDate: d('2026-03-01') }), 1, 'read');
      await ctx.repos.habits.create(habitDraft({ name: 'Run', icon: '🏃', startDate: d('2026-03-01') }), 2, 'run');
      await ctx.repos.checkIns.add('read', d('2026-03-05'), 1);
      await ctx.repos.checkIns.add('run', d('2026-03-05'), 1);
      await ctx.repos.checkIns.add('read', d('2026-03-06'), 1);
    });

    it('labels cells with completed and due counts and shows today by default', async () => {
      await renderWithApp(ctx, <CalendarScreen />);
      expect(screen.getByRole('button', { name: 'Mar 5, 2026: 2 of 2' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Mar 6, 2026: 1 of 2' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Feb 20, 2026: 0 of 0' })).toBeOnTheScreen();
      expect(screen.getByRole('heading', { name: 'Tuesday, March 10' })).toBeOnTheScreen();
      expect(screen.getByText('Nothing checked in.')).toBeOnTheScreen();
    });

    it('does not let future padding cells be selected', async () => {
      await renderWithApp(ctx, <CalendarScreen />);
      expect(screen.getByRole('button', { name: 'Mar 12, 2026: 0 of 0' })).toBeDisabled();
    });

    it('shows the habits completed on a selected day', async () => {
      const user = userEvent.setup();
      await renderWithApp(ctx, <CalendarScreen />);
      await user.press(screen.getByRole('button', { name: 'Mar 5, 2026: 2 of 2' }));
      expect(screen.getByRole('heading', { name: 'Thursday, March 5' })).toBeOnTheScreen();
      expect(screen.getByText('2 of 2 habits done')).toBeOnTheScreen();
      expect(screen.getByText('✓ 📚 Read')).toBeOnTheScreen();
      expect(screen.getByText('✓ 🏃 Run')).toBeOnTheScreen();
    });

    it('filters to a single habit', async () => {
      const user = userEvent.setup();
      await renderWithApp(ctx, <CalendarScreen />);
      await user.press(screen.getByRole('radio', { name: '🏃 Run' }));
      expect(screen.getByRole('radio', { name: '🏃 Run' })).toBeChecked();
      expect(screen.getByRole('button', { name: 'Mar 6, 2026: 0 of 1' })).toBeOnTheScreen();
      await user.press(screen.getByRole('button', { name: 'Mar 5, 2026: 1 of 1' }));
      expect(screen.queryByText('✓ 📚 Read')).not.toBeOnTheScreen();
      expect(screen.getByText('✓ 🏃 Run')).toBeOnTheScreen();
    });
  });
});
