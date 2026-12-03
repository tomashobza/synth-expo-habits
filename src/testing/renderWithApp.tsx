import { render } from '@testing-library/react-native';
import { renderRouter, type MockContextConfig } from 'expo-router/testing-library';
import { Stack } from 'expo-router';
import type { ComponentType, ReactElement, ReactNode } from 'react';

import { I18nProvider } from '@/i18n/I18nProvider';
import { localeOf } from '@/state/appStore';
import { StoreProvider, useAppStore, useServices } from '@/state/StoreProvider';
import { ThemeProvider } from '@/theme/ThemeProvider';

import type { TestContext } from './testServices';

function Preferences({ children }: { children: ReactNode }) {
  const services = useServices();
  const settings = useAppStore((s) => s.settings);
  return (
    <ThemeProvider scheme={settings.theme === 'dark' ? 'dark' : 'light'}>
      <I18nProvider locale={localeOf(settings, services)}>{children}</I18nProvider>
    </ThemeProvider>
  );
}

export function TestProviders({ ctx, children }: { ctx: TestContext; children: ReactNode }) {
  return (
    <StoreProvider store={ctx.store} services={ctx.services}>
      <Preferences>{children}</Preferences>
    </StoreProvider>
  );
}

/** Renders a single component with app providers; the store is loaded first. */
export async function renderWithApp(ctx: TestContext, ui: ReactElement) {
  await ctx.store.getState().load();
  return render(ui, { wrapper: ({ children }) => <TestProviders ctx={ctx}>{children}</TestProviders> });
}

/** Renders an expo-router tree whose root layout provides the app context. */
export async function renderAppRouter(ctx: TestContext, routes: Record<string, ComponentType>, initialUrl = '/') {
  await ctx.store.getState().load();
  function Layout() {
    return (
      <TestProviders ctx={ctx}>
        <Stack />
      </TestProviders>
    );
  }
  const config: MockContextConfig = { _layout: Layout, ...routes };
  return renderRouter(config, { initialUrl });
}
