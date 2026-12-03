import { Pressable, StyleSheet, View } from 'react-native';

import { CheckButton } from '@/components/CheckButton';
import { ThemedText } from '@/components/ThemedText';
import { describeStreak } from '@/i18n/describe';
import { useI18n } from '@/i18n/I18nProvider';
import { useTheme } from '@/theme/ThemeProvider';

import type { TodayRow } from './todayModel';

export function HabitCheckRow({ row, onToggle, onOpen }: { row: TodayRow; onToggle: () => void; onOpen: () => void }) {
  const theme = useTheme();
  const { t } = useI18n();
  const { habit, done, streak, progress } = row;
  const color = theme.habit[habit.color];
  const details = [
    progress ? t('today.weekProgress', { done: progress.done, target: progress.target }) : null,
    streak.current > 0 ? t('today.streak', { streak: describeStreak(streak, streak.current, t) }) : null,
  ].filter(Boolean);

  return (
    <View style={[styles.row, { borderBottomColor: theme.colors.border }]}>
      <Pressable role="link" aria-label={habit.name} onPress={onOpen} style={styles.main}>
        <View style={[styles.icon, { backgroundColor: color + '22' }]}>
          <ThemedText style={{ fontSize: 20 }}>{habit.icon || habit.name.slice(0, 1).toUpperCase()}</ThemedText>
        </View>
        <View style={{ flex: 1 }}>
          <ThemedText style={done ? { textDecorationLine: 'line-through', color: theme.colors.textMuted } : undefined}>
            {habit.name}
          </ThemedText>
          {details.length > 0 ? <ThemedText variant="small">{details.join(' · ')}</ThemedText> : null}
        </View>
      </Pressable>
      <CheckButton
        checked={done}
        color={color}
        label={t(done ? 'today.markUndone' : 'today.markDone', { name: habit.name })}
        onPress={onToggle}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
