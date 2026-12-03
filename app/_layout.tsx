import { getLocales } from 'expo-localization';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useI18n } from '@/i18n/I18nProvider';
import { AppProviders } from '@/state/AppProviders';
import { openAppServices } from '@/state/openAppServices';

function RootStack() {
  const { t } = useI18n();
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false, title: t('app.name') }} />
      <Stack.Screen name="habits/new" options={{ title: t('form.newTitle'), presentation: 'modal' }} />
      <Stack.Screen name="habits/[id]/index" options={{ title: '' }} />
      <Stack.Screen name="habits/[id]/edit" options={{ title: t('form.editTitle'), presentation: 'modal' }} />
      <Stack.Screen name="settings/backup" options={{ title: t('backup.title') }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProviders open={openAppServices} deviceLanguages={getLocales().map((l) => l.languageTag)}>
        <RootStack />
      </AppProviders>
    </SafeAreaProvider>
  );
}
