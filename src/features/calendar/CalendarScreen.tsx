import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { HeatLegend, HeatmapGrid } from '@/components/HeatmapGrid';
import { Screen } from '@/components/Screen';
import { ThemedText } from '@/components/ThemedText';
import type { LocalDate } from '@/domain/date/localDate';
import { sortHabits } from '@/domain/habit';
import { formatLongDate } from '@/i18n/format';
import { useI18n } from '@/i18n/I18nProvider';
import { useAppStore, useServices, useToday } from '@/state/StoreProvider';
import { useTheme } from '@/theme/ThemeProvider';

import { buildCalendarHeatmap } from './calendarModel';

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors, radius } = useTheme();
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={label}
      onPress={onPress}
      style={[
        styles.chip,
        { borderRadius: radius.pill, backgroundColor: selected ? colors.primary : colors.surfaceMuted },
      ]}
    >
      <ThemedText style={{ color: selected ? colors.onPrimary : colors.text }}>{label}</ThemedText>
    </Pressable>
  );
}

export function CalendarScreen() {
  const { t, locale } = useI18n();
  const { clock } = useServices();
  const today = useToday();
  const habits = useAppStore((s) => s.habits);
  const checkIns = useAppStore((s) => s.checkIns);
  const weekStart = useAppStore((s) => s.settings.weekStart);
  const [habitId, setHabitId] = useState<string | null>(null);
  const [selected, setSelected] = useState<LocalDate | null>(today);

  const heatmap = useMemo(
    () => buildCalendarHeatmap(habits, checkIns, habitId, today, weekStart, clock.timeZone()),
    [habits, checkIns, habitId, today, weekStart, clock],
  );

  if (habits.length === 0) {
    return (
      <Screen>
        <EmptyState title={t('calendar.empty')} />
      </Screen>
    );
  }

  const cell = selected ? heatmap.weeks.flat().find((c) => c.date === selected && c.inRange) : undefined;
  const doneThatDay = selected
    ? checkIns
        .filter((c) => c.date === selected && (!habitId || c.habitId === habitId))
        .map((c) => habits.find((h) => h.id === c.habitId))
        .filter((h) => h !== undefined)
    : [];

  return (
    <Screen>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
        role="radiogroup"
      >
        <Chip label={t('calendar.allHabits')} selected={habitId === null} onPress={() => setHabitId(null)} />
        {sortHabits(habits.filter((h) => h.archivedAt === null)).map((h) => (
          <Chip
            key={h.id}
            label={`${h.icon} ${h.name}`.trim()}
            selected={habitId === h.id}
            onPress={() => setHabitId(h.id)}
          />
        ))}
      </ScrollView>

      <Card style={{ gap: 12 }}>
        <HeatmapGrid heatmap={heatmap} weekStart={weekStart} selected={selected} onSelect={setSelected} />
        <HeatLegend />
      </Card>

      {selected && cell ? (
        <Card style={{ gap: 6 }}>
          <ThemedText variant="title" role="heading">
            {formatLongDate(selected, locale)}
          </ThemedText>
          <ThemedText variant="muted">
            {t('calendar.completedOf', { completed: cell.completed, due: cell.due })}
          </ThemedText>
          {doneThatDay.length === 0 ? <ThemedText variant="small">{t('calendar.nothingDone')}</ThemedText> : null}
          {doneThatDay.map((h) => (
            <ThemedText key={h.id}>
              ✓ {h.icon ? `${h.icon} ` : ''}
              {h.name}
            </ThemedText>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 14, minHeight: 36, justifyContent: 'center' },
});
