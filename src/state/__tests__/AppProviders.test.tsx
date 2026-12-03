import { render, screen, userEvent } from '@testing-library/react-native';
import { Text } from 'react-native';

import { DatabaseTooNewError } from '@/data';
import type { LocalDate } from '@/domain/date/localDate';
import { useI18n } from '@/i18n/I18nProvider';
import { createTestContext } from '@/testing/testServices';
import { useTheme } from '@/theme/ThemeProvider';

import { AppProviders } from '../AppProviders';
import { useAppStore } from '../StoreProvider';

function Probe() {
  const { t } = useI18n();
  const theme = useTheme();
  const count = useAppStore((s) => s.habits.length);
  return (
    <Text>
      {t('tabs.today')} {theme.scheme} {count}
    </Text>
  );
}

describe('AppProviders', () => {
  it('opens services, loads the store and applies saved preferences', async () => {
    const ctx = await createTestContext({ today: '2026-03-10' as LocalDate });
    await ctx.repos.settings.save({ theme: 'dark', language: 'cs', weekStart: 1, remindersEnabled: true });
    await render(
      <AppProviders open={async () => ctx.services}>
        <Probe />
      </AppProviders>,
    );
    expect(await screen.findByText('Dnes dark 0')).toBeOnTheScreen();
  });

  it('shows a retryable error when opening fails', async () => {
    const user = userEvent.setup();
    const ctx = await createTestContext();
    const open = jest.fn().mockRejectedValueOnce(new Error('disk full')).mockResolvedValueOnce(ctx.services);
    await render(
      <AppProviders open={open} deviceLanguages={['en-US']}>
        <Probe />
      </AppProviders>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not open the habit database.');
    await user.press(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Today light 0')).toBeOnTheScreen();
    expect(open).toHaveBeenCalledTimes(2);
  });

  it('tells the user to update when the database is from a newer version', async () => {
    await render(
      <AppProviders open={() => Promise.reject(new DatabaseTooNewError(9, 2))} deviceLanguages={['cs-CZ']}>
        <Probe />
      </AppProviders>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Data uložila novější verze aplikace. Aktualizujte prosím aplikaci.',
    );
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });

  it('shows a retryable error when loading data fails', async () => {
    const user = userEvent.setup();
    const ctx = await createTestContext();
    const listAll = jest.spyOn(ctx.repos.checkIns, 'listAll').mockRejectedValueOnce(new Error('corrupt'));
    await render(
      <AppProviders open={async () => ctx.services}>
        <Probe />
      </AppProviders>,
    );
    await user.press(await screen.findByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Today light 0')).toBeOnTheScreen();
    listAll.mockRestore();
  });
});
