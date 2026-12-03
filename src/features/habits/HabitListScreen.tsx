import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { IconButton } from '@/components/IconButton';
import { Screen } from '@/components/Screen';
import { SwitchRow } from '@/components/SwitchRow';
import { ThemedText } from '@/components/ThemedText';
import { sortHabits, type Habit } from '@/domain/habit';
import { describeSchedule } from '@/i18n/describe';
import { useI18n } from '@/i18n/I18nProvider';
import { useAppStore } from '@/state/StoreProvider';
import { useTheme } from '@/theme/ThemeProvider';

function HabitListItem({ habit, children }: { habit: Habit; children?: ReactNode }) {
  const router = useRouter();
  const theme = useTheme();
  const { t, locale } = useI18n();
  const weekStart = useAppStore((s) => s.settings.weekStart);
  return (
    <View style={[styles.item, { borderBottomColor: theme.colors.border }]}>
      <View style={[styles.swatch, { backgroundColor: theme.habit[habit.color] }]} />
      <Pressable
        role="link"
        aria-label={habit.name}
        style={{ flex: 1 }}
        onPress={() => router.push(`/habits/${habit.id}`)}
      >
        <ThemedText>
          {habit.icon ? `${habit.icon} ` : ''}
          {habit.name}
        </ThemedText>
        <ThemedText variant="small">{describeSchedule(habit.schedule, t, locale, weekStart)}</ThemedText>
      </Pressable>
      {children}
    </View>
  );
}

export function HabitListScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const habits = useAppStore((s) => s.habits);
  const moveHabit = useAppStore((s) => s.moveHabit);
  const setArchived = useAppStore((s) => s.setArchived);
  const [showArchived, setShowArchived] = useState(false);

  const active = sortHabits(habits.filter((h) => h.archivedAt === null));
  const archived = habits
    .filter((h) => h.archivedAt !== null)
    .sort((a, b) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0));

  return (
    <Screen>
      {active.length === 0 ? (
        <EmptyState
          title={t('habits.empty')}
          action={{ label: t('today.empty.action'), onPress: () => router.push('/habits/new') }}
        />
      ) : (
        <Card>
          {active.map((h, i) => (
            <HabitListItem key={h.id} habit={h}>
              <IconButton
                icon="↑"
                label={t('habits.moveUp', { name: h.name })}
                disabled={i === 0}
                onPress={() => moveHabit(h.id, -1)}
              />
              <IconButton
                icon="↓"
                label={t('habits.moveDown', { name: h.name })}
                disabled={i === active.length - 1}
                onPress={() => moveHabit(h.id, 1)}
              />
            </HabitListItem>
          ))}
        </Card>
      )}
      {active.length > 0 ? (
        <Button label={t('today.newHabit')} variant="secondary" onPress={() => router.push('/habits/new')} />
      ) : null}

      <SwitchRow label={t('habits.showArchived')} value={showArchived} onChange={setShowArchived} />
      {showArchived ? (
        <View style={{ gap: 8 }}>
          <ThemedText variant="label" role="heading">
            {t('habits.archivedSection')}
          </ThemedText>
          <Card>
            {archived.length === 0 ? <ThemedText variant="muted">{t('habits.noArchived')}</ThemedText> : null}
            {archived.map((h) => (
              <HabitListItem key={h.id} habit={h}>
                <Button
                  label={t('habits.restore')}
                  variant="ghost"
                  accessibilityLabel={`${t('habits.restore')} ${h.name}`}
                  onPress={() => setArchived(h.id, false)}
                />
              </HabitListItem>
            ))}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  swatch: { width: 10, height: 36, borderRadius: 5 },
});
