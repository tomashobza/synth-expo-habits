import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SwitchRow } from '@/components/SwitchRow';
import { ThemedText } from '@/components/ThemedText';
import type { LanguagePreference, ThemePreference } from '@/domain/settings';
import type { PermissionState } from '@/features/reminders/scheduler';
import { useI18n } from '@/i18n/I18nProvider';
import { useAppStore, useServices } from '@/state/StoreProvider';

export function SettingsScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { scheduler } = useServices();
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const syncReminders = useAppStore((s) => s.syncReminders);
  const [permission, setPermission] = useState<PermissionState | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (scheduler.supported) {
      scheduler.getPermission().then((p) => {
        if (!cancelled) setPermission(p);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [scheduler]);

  const requestPermission = async () => {
    const p = await scheduler.requestPermission();
    setPermission(p);
    if (p === 'granted') await syncReminders();
  };

  const themes: { value: ThemePreference; label: string }[] = [
    { value: 'system', label: t('settings.theme.system') },
    { value: 'light', label: t('settings.theme.light') },
    { value: 'dark', label: t('settings.theme.dark') },
  ];
  const languages: { value: LanguagePreference; label: string }[] = [
    { value: 'system', label: t('settings.language.system') },
    { value: 'en', label: t('settings.language.en') },
    { value: 'cs', label: t('settings.language.cs') },
  ];
  const weekStarts: { value: 1 | 7; label: string }[] = [
    { value: 1, label: t('settings.weekStart.monday') },
    { value: 7, label: t('settings.weekStart.sunday') },
  ];

  return (
    <Screen>
      <Section title={t('settings.appearance')}>
        <ThemedText>{t('settings.theme')}</ThemedText>
        <SegmentedControl
          label={t('settings.theme')}
          segments={themes}
          value={settings.theme}
          onChange={(theme) => updateSettings({ theme })}
        />
        <ThemedText>{t('settings.language')}</ThemedText>
        <SegmentedControl
          label={t('settings.language')}
          segments={languages}
          value={settings.language}
          onChange={(language) => updateSettings({ language })}
        />
        <ThemedText>{t('settings.weekStart')}</ThemedText>
        <SegmentedControl
          label={t('settings.weekStart')}
          segments={weekStarts}
          value={settings.weekStart}
          onChange={(weekStart) => updateSettings({ weekStart })}
        />
      </Section>

      <Section title={t('settings.reminders')}>
        {scheduler.supported ? (
          <>
            <SwitchRow
              label={t('settings.remindersEnabled')}
              value={settings.remindersEnabled}
              onChange={(remindersEnabled) => updateSettings({ remindersEnabled })}
            />
            {permission ? <ThemedText variant="small">{t(`settings.permission.${permission}`)}</ThemedText> : null}
            {permission === 'undetermined' ? (
              <Button label={t('settings.permission.request')} variant="secondary" onPress={requestPermission} />
            ) : null}
          </>
        ) : (
          <ThemedText variant="small">{t('settings.permission.unsupported')}</ThemedText>
        )}
      </Section>

      <Section title={t('settings.data')}>
        <Button label={t('settings.backup')} variant="secondary" onPress={() => router.push('/settings/backup')} />
      </Section>

      <Section title={t('settings.about')}>
        <ThemedText variant="small">
          {t('settings.version', { version: Constants.expoConfig?.version ?? '0.0.0' })}
        </ThemedText>
      </Section>
    </Screen>
  );
}
