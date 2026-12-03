import { Link, Stack } from 'expo-router';

import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { useI18n } from '@/i18n/I18nProvider';

export default function NotFound() {
  const { t } = useI18n();
  return (
    <Screen>
      <Stack.Screen options={{ title: t('notFound.title') }} />
      <ThemedText variant="title">{t('notFound.title')}</ThemedText>
      <Link href="/">
        <ThemedText style={{ textDecorationLine: 'underline' }}>{t('notFound.home')}</ThemedText>
      </Link>
    </Screen>
  );
}
