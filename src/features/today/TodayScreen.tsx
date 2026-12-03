import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import { formatLongDate } from '@/i18n/format';
import { useI18n } from '@/i18n/I18nProvider';
import { useAppStore, useDoneSets, useToday } from '@/state/StoreProvider';

import { HabitCheckRow } from './HabitCheckRow';
import { buildTodayModel } from './todayModel';

export function TodayScreen() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const today = useToday();
  const habits = useAppStore((s) => s.habits);
  const weekStart = useAppStore((s) => s.settings.weekStart);
  const toggleCheckIn = useAppStore((s) => s.toggleCheckIn);
  const doneSets = useDoneSets();
  const model = useMemo(
    () => buildTodayModel(habits, doneSets, today, weekStart),
    [habits, doneSets, today, weekStart],
  );
  const hasHabits = habits.some((h) => h.archivedAt === null);

  const open = (id: string) => router.push(`/habits/${id}`);
  const newHabit = () => router.push('/habits/new');

  if (!hasHabits) {
    return (
      <Screen>
        <EmptyState
          title={t('today.empty.title')}
          body={t('today.empty.body')}
          action={{ label: t('today.empty.action'), onPress: newHabit }}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ gap: 6 }}>
        <ThemedText variant="display" role="heading">
          {formatLongDate(today, locale)}
        </ThemedText>
        {model.dueCount > 0 ? (
          <>
            <ThemedText variant="muted">
              {model.doneCount === model.dueCount
                ? t('today.allDone')
                : t('today.progress', { done: model.doneCount, total: model.dueCount })}
            </ThemedText>
            <ProgressBar
              value={model.doneCount / model.dueCount}
              label={t('today.progress', { done: model.doneCount, total: model.dueCount })}
            />
          </>
        ) : (
          <ThemedText variant="muted">{t('today.nothingDue')}</ThemedText>
        )}
      </View>

      {model.due.length > 0 ? (
        <Card>
          {model.due.map((row) => (
            <HabitCheckRow
              key={row.habit.id}
              row={row}
              onOpen={() => open(row.habit.id)}
              onToggle={() => toggleCheckIn(row.habit.id, today)}
            />
          ))}
        </Card>
      ) : null}

      {model.other.length > 0 ? (
        <View style={{ gap: 8 }}>
          <ThemedText variant="label" role="heading">
            {t('today.otherHabits')}
          </ThemedText>
          <Card>
            {model.other.map((row) => (
              <HabitCheckRow
                key={row.habit.id}
                row={row}
                onOpen={() => open(row.habit.id)}
                onToggle={() => toggleCheckIn(row.habit.id, today)}
              />
            ))}
          </Card>
        </View>
      ) : null}

      <Button label={t('today.newHabit')} variant="secondary" onPress={newHabit} />
    </Screen>
  );
}
