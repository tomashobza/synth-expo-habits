import { Tabs } from 'expo-router/js-tabs';
import { Text, type ColorValue } from 'react-native';

import { useI18n } from '@/i18n/I18nProvider';

const icon = (glyph: string) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Text style={{ color, fontSize: 18 }}>{glyph}</Text>;
  };

export default function TabsLayout() {
  const { t } = useI18n();
  return (
    <Tabs>
      <Tabs.Screen name="index" options={{ title: t('tabs.today'), tabBarIcon: icon('●') }} />
      <Tabs.Screen name="habits" options={{ title: t('tabs.habits'), tabBarIcon: icon('☰') }} />
      <Tabs.Screen name="calendar" options={{ title: t('tabs.calendar'), tabBarIcon: icon('▦') }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings'), tabBarIcon: icon('⚙') }} />
    </Tabs>
  );
}
