import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, useColorScheme, View } from 'react-native';

import { Button } from '@/components/Button';
import { ThemedText } from '@/components/ThemedText';
import { DatabaseTooNewError, MigrationError } from '@/data';
import { I18nProvider } from '@/i18n/I18nProvider';
import { createTranslator, resolveLocale } from '@/i18n/translate';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { darkTheme, lightTheme, resolveScheme } from '@/theme/theme';

import { createAppStore, localeOf, type AppServices, type AppStore } from './appStore';
import { StoreProvider, useAppStore, useServices } from './StoreProvider';

type Boot =
  { kind: 'loading' } | { kind: 'failed'; error: unknown } | { kind: 'ready'; services: AppServices; store: AppStore };

function Centered({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <View style={[styles.center, { backgroundColor: colors.background }]}>{children}</View>;
}

function BootFailure({
  error,
  onRetry,
  deviceLanguages,
}: {
  error: unknown;
  onRetry: () => void;
  deviceLanguages: readonly string[];
}) {
  const t = createTranslator(resolveLocale('system', deviceLanguages));
  const tooNew =
    error instanceof DatabaseTooNewError ||
    (error instanceof MigrationError && error.cause instanceof DatabaseTooNewError);
  return (
    <Centered>
      <ThemedText role="alert" style={{ textAlign: 'center' }}>
        {t(tooNew ? 'app.databaseTooNew' : 'app.loadFailed')}
      </ThemedText>
      {!tooNew ? <Button label={t('app.retry')} onPress={onRetry} /> : null}
    </Centered>
  );
}

/** Applies the user's theme and language once settings are loaded. */
function Preferences({ children }: { children: ReactNode }) {
  const services = useServices();
  const system = useColorScheme();
  const settings = useAppStore((s) => s.settings);
  const status = useAppStore((s) => s.status);
  const error = useAppStore((s) => s.error);
  const load = useAppStore((s) => s.load);
  const scheme = resolveScheme(settings.theme, system === 'dark' ? 'dark' : 'light');
  const locale = localeOf(settings, services);
  const navTheme = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const palette = scheme === 'dark' ? darkTheme : lightTheme;

  return (
    <ThemeProvider scheme={scheme}>
      <I18nProvider locale={locale}>
        <NavigationThemeProvider
          value={{
            ...navTheme,
            colors: {
              ...navTheme.colors,
              background: palette.colors.background,
              card: palette.colors.surface,
              text: palette.colors.text,
              primary: palette.colors.primary,
              border: palette.colors.border,
            },
          }}
        >
          <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
          {status === 'ready' ? (
            children
          ) : status === 'error' ? (
            <BootFailure error={error} onRetry={load} deviceLanguages={[locale]} />
          ) : (
            <Centered>
              <ActivityIndicator />
            </Centered>
          )}
        </NavigationThemeProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

export function AppProviders({
  open,
  deviceLanguages = [],
  children,
}: {
  open: () => Promise<AppServices>;
  deviceLanguages?: readonly string[];
  children: ReactNode;
}) {
  const [boot, setBoot] = useState<Boot>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    open()
      .then((services) => {
        if (cancelled) return;
        const store = createAppStore(services);
        setBoot({ kind: 'ready', services, store });
        return store.getState().load();
      })
      .catch((error: unknown) => {
        if (!cancelled) setBoot({ kind: 'failed', error });
      });
    return () => {
      cancelled = true;
    };
  }, [open, attempt]);

  const retry = () => {
    setBoot({ kind: 'loading' });
    setAttempt((n) => n + 1);
  };

  if (boot.kind !== 'ready') {
    return (
      <ThemeProvider scheme="light">
        {boot.kind === 'failed' ? (
          <BootFailure error={boot.error} onRetry={retry} deviceLanguages={deviceLanguages} />
        ) : (
          <Centered>
            <ActivityIndicator />
          </Centered>
        )}
      </ThemeProvider>
    );
  }

  return (
    <StoreProvider store={boot.store} services={boot.services}>
      <Preferences>{children}</Preferences>
    </StoreProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
});
