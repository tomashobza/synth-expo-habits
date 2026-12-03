import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { ColorPicker } from '@/components/ColorPicker';
import { IconPicker } from '@/components/IconPicker';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Stepper } from '@/components/Stepper';
import { SwitchRow } from '@/components/SwitchRow';
import { TextField } from '@/components/TextField';
import { ThemedText } from '@/components/ThemedText';
import { WeekdayPicker } from '@/components/WeekdayPicker';
import { DESCRIPTION_MAX_LENGTH, NAME_MAX_LENGTH, type HabitField, type HabitValidationError } from '@/domain/habit';
import { useI18n } from '@/i18n/I18nProvider';
import { useAppStore, useServices, useToday } from '@/state/StoreProvider';

import { initialFormValues, validateForm, type HabitFormValues, type ScheduleKind } from './formState';

export function HabitFormScreen({ habitId }: { habitId?: string }) {
  const router = useRouter();
  const { t } = useI18n();
  const today = useToday();
  const { onError } = useServices();
  const habit = useAppStore((s) => (habitId ? (s.habits.find((h) => h.id === habitId) ?? null) : null));
  const weekStart = useAppStore((s) => s.settings.weekStart);
  const createHabit = useAppStore((s) => s.createHabit);
  const updateHabit = useAppStore((s) => s.updateHabit);

  const [values, setValues] = useState<HabitFormValues>(() => initialFormValues(habit, today));
  const [errors, setErrors] = useState<Partial<Record<HabitField, HabitValidationError>>>({});
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const set = <K extends keyof HabitFormValues>(key: K, value: HabitFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));
  const errorText = (field: HabitField) => (errors[field] ? t(`form.error.${errors[field]}`) : null);

  if (habitId && !habit) {
    return (
      <Screen>
        <ThemedText>{t('detail.notFound')}</ThemedText>
      </Screen>
    );
  }

  const save = async () => {
    const result = validateForm(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setSaving(true);
    setSaveFailed(false);
    try {
      if (habitId) await updateHabit(habitId, result.value);
      else await createHabit(result.value);
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (e) {
      onError?.(e, 'saveHabit');
      setSaveFailed(true);
      setSaving(false);
    }
  };

  const scheduleSegments: { value: ScheduleKind; label: string }[] = [
    { value: 'daily', label: t('schedule.daily') },
    { value: 'weekdays', label: t('schedule.weekdays') },
    { value: 'timesPerWeek', label: t('schedule.timesPerWeek') },
  ];

  return (
    <Screen>
      <Stack.Screen options={{ title: t(habitId ? 'form.editTitle' : 'form.newTitle') }} />
      <TextField
        label={t('form.name')}
        placeholder={t('form.namePlaceholder')}
        value={values.name}
        maxLength={NAME_MAX_LENGTH + 20}
        onChangeText={(v) => set('name', v)}
        error={errorText('name')}
        autoFocus={!habitId}
      />
      <TextField
        label={t('form.description')}
        placeholder={t('form.descriptionPlaceholder')}
        value={values.description}
        maxLength={DESCRIPTION_MAX_LENGTH + 20}
        onChangeText={(v) => set('description', v)}
        error={errorText('description')}
        multiline
      />

      <Section title={t('form.icon')}>
        <IconPicker label={t('form.icon')} value={values.icon} onChange={(v) => set('icon', v)} />
      </Section>
      <Section title={t('form.color')}>
        <ColorPicker label={t('form.color')} value={values.color} onChange={(v) => set('color', v)} />
      </Section>

      <Section title={t('form.schedule')}>
        <SegmentedControl
          label={t('form.schedule')}
          segments={scheduleSegments}
          value={values.scheduleKind}
          onChange={(v) => set('scheduleKind', v)}
        />
        {values.scheduleKind === 'weekdays' ? (
          <WeekdayPicker
            label={t('form.days')}
            value={values.days}
            weekStart={weekStart}
            onChange={(v) => set('days', v)}
          />
        ) : null}
        {values.scheduleKind === 'timesPerWeek' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <ThemedText>{t('form.timesPerWeek')}</ThemedText>
            <Stepper
              label={t('form.timesPerWeek')}
              value={values.times}
              min={1}
              max={6}
              onChange={(v) => set('times', v)}
              decreaseLabel={t('form.decrease')}
              increaseLabel={t('form.increase')}
            />
          </View>
        ) : null}
        {errorText('schedule') ? (
          <ThemedText variant="error" role="alert">
            {errorText('schedule')}
          </ThemedText>
        ) : null}
        <TextField
          label={t('form.startDate')}
          hint={t('form.startDateHint')}
          value={values.startDate}
          onChangeText={(v) => set('startDate', v)}
          error={errorText('startDate')}
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
        />
      </Section>

      <Section title={t('form.reminder')}>
        <SwitchRow
          label={t('form.reminder')}
          value={values.reminderEnabled}
          onChange={(v) => set('reminderEnabled', v)}
        />
        {values.reminderEnabled ? (
          <TextField
            label={t('form.reminderTime')}
            hint={t('form.reminderTimeHint')}
            value={values.reminderTime}
            onChangeText={(v) => set('reminderTime', v)}
            error={errorText('reminder')}
            keyboardType="numbers-and-punctuation"
          />
        ) : null}
      </Section>

      {saveFailed ? (
        <ThemedText variant="error" role="alert">
          {t('form.saveFailed')}
        </ThemedText>
      ) : null}
      <Button label={t('common.save')} onPress={save} busy={saving} />
    </Screen>
  );
}
