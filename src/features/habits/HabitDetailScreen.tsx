import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { confirm } from '@/components/confirm';
import { MonthCalendar } from '@/components/MonthCalendar';
import { ProgressBar } from '@/components/ProgressBar';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { StatTile } from '@/components/StatTile';
import { ThemedText } from '@/components/ThemedText';
import type { CheckInRejection } from '@/domain/checkins';
import { addMonths, fromParts, toParts, type LocalDate } from '@/domain/date/localDate';
import { localDateOf } from '@/domain/date/timezone';
import { orderedWeekdays } from '@/domain/heatmap';
import { nextReminderAt } from '@/domain/reminders';
import { isScheduledOn } from '@/domain/schedule';
import { completionRate, trailingWindow, weekdayBreakdown } from '@/domain/stats';
import { computeStreaks, totalCompletions } from '@/domain/streaks';
import { describeSchedule, describeStreak } from '@/i18n/describe';
import { formatDateTime, formatMediumDate, formatPercent, formatWeekdayShort } from '@/i18n/format';
import { useI18n } from '@/i18n/I18nProvider';
import { useAppStore, useDoneSet, useServices, useToday } from '@/state/StoreProvider';
import { useTheme } from '@/theme/ThemeProvider';

export function HabitDetailScreen({ habitId }: { habitId: string }) {
  const router = useRouter();
  const theme = useTheme();
  const { t, locale } = useI18n();
  const { clock } = useServices();
  const today = useToday();
  const habit = useAppStore((s) => s.habits.find((h) => h.id === habitId) ?? null);
  const weekStart = useAppStore((s) => s.settings.weekStart);
  const remindersEnabled = useAppStore((s) => s.settings.remindersEnabled);
  const toggleCheckIn = useAppStore((s) => s.toggleCheckIn);
  const setArchived = useAppStore((s) => s.setArchived);
  const deleteHabit = useAppStore((s) => s.deleteHabit);
  const done = useDoneSet(habitId);
  const [month, setMonth] = useState(() => toParts(today));
  const [rejection, setRejection] = useState<CheckInRejection | null>(null);

  // archived habits are evaluated as of the day they were archived
  const asOf: LocalDate = habit && habit.archivedAt !== null ? localDateOf(habit.archivedAt, clock.timeZone()) : today;

  const stats = useMemo(() => {
    if (!habit) return null;
    const window = trailingWindow(asOf, 30);
    return {
      streak: computeStreaks(habit, done, asOf, weekStart),
      rate: completionRate(habit, done, window.start, window.end, asOf, weekStart),
      total: totalCompletions(habit, done, asOf),
      byWeekday: weekdayBreakdown(habit, done, habit.startDate, asOf, asOf),
    };
  }, [habit, done, asOf, weekStart]);

  if (!habit || !stats) {
    return (
      <Screen>
        <ThemedText>{t('detail.notFound')}</ThemedText>
      </Screen>
    );
  }

  const color = theme.habit[habit.color];
  const archived = habit.archivedAt !== null;
  const next = remindersEnabled ? nextReminderAt(habit, clock.now(), clock.timeZone()) : null;

  const onPressDay = async (date: LocalDate) => {
    setRejection(await toggleCheckIn(habit.id, date));
  };

  const onDelete = async () => {
    const ok = await confirm(t('detail.deleteTitle'), t('detail.deleteBody', { name: habit.name }), {
      confirm: t('common.delete'),
      cancel: t('common.cancel'),
    });
    if (!ok) return;
    await deleteHabit(habit.id);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const byWeekday = new Map(stats.byWeekday.map((r) => [r.weekday, r]));

  return (
    <Screen>
      <Stack.Screen options={{ title: habit.name }} />
      <View style={{ gap: 4 }}>
        <ThemedText variant="display" role="heading">
          {habit.icon ? `${habit.icon} ` : ''}
          {habit.name}
        </ThemedText>
        {habit.description ? <ThemedText variant="muted">{habit.description}</ThemedText> : null}
        <ThemedText variant="muted">
          {describeSchedule(habit.schedule, t, locale, weekStart)} ·{' '}
          {t('detail.since', { date: formatMediumDate(habit.startDate, locale) })}
        </ThemedText>
        <ThemedText variant="small">
          {habit.reminder?.enabled ? t('detail.reminderAt', { time: habit.reminder.time }) : t('detail.reminderOff')}
          {next !== null
            ? ` · ${t('detail.nextReminder', { when: formatDateTime(next, locale, clock.timeZone()) })}`
            : ''}
        </ThemedText>
        {archived ? <ThemedText variant="small">{t('detail.archived')}</ThemedText> : null}
      </View>

      <View style={styles.tiles}>
        <StatTile label={t('detail.currentStreak')} value={describeStreak(stats.streak, stats.streak.current, t)} />
        <StatTile label={t('detail.longestStreak')} value={describeStreak(stats.streak, stats.streak.longest, t)} />
        <StatTile label={t('detail.rate30')} value={formatPercent(stats.rate.rate, locale)} />
        <StatTile label={t('detail.total')} value={stats.total.toLocaleString(locale)} />
      </View>

      <Card>
        <MonthCalendar
          year={month.year}
          month={month.month}
          weekStart={weekStart}
          today={today}
          done={done}
          color={color}
          isScheduled={(d) => d >= habit.startDate && isScheduledOn(habit.schedule, d)}
          onPressDay={onPressDay}
          onChangeMonth={(delta) => setMonth((m) => toParts(addMonths(fromParts({ ...m, day: 1 }), delta)))}
        />
        {rejection ? (
          <ThemedText variant="error" role="alert">
            {t(`detail.cannotCheckIn.${rejection}`)}
          </ThemedText>
        ) : null}
      </Card>

      <Section title={t('detail.byWeekday')}>
        {orderedWeekdays(weekStart).map((w) => {
          const row = byWeekday.get(w)!;
          const ratio = row.expected === 0 ? 0 : Math.min(1, row.completed / row.expected);
          return (
            <View key={w} style={styles.weekdayRow}>
              <ThemedText variant="small" style={styles.weekdayName}>
                {formatWeekdayShort(w, locale)}
              </ThemedText>
              <View style={{ flex: 1 }}>
                <ProgressBar
                  value={ratio}
                  color={color}
                  label={`${formatWeekdayShort(w, locale)} ${row.completed}/${row.expected}`}
                />
              </View>
              <ThemedText variant="small" style={styles.weekdayCount}>
                {row.completed}/{row.expected}
              </ThemedText>
            </View>
          );
        })}
      </Section>

      <View style={{ gap: 8 }}>
        {!archived ? (
          <Button
            label={t('common.edit')}
            variant="secondary"
            onPress={() => router.push(`/habits/${habit.id}/edit`)}
          />
        ) : null}
        <Button
          label={archived ? t('detail.unarchive') : t('detail.archive')}
          variant="secondary"
          onPress={() => setArchived(habit.id, !archived)}
        />
        <Button label={t('common.delete')} variant="danger" onPress={onDelete} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  weekdayRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  weekdayName: { width: 36 },
  weekdayCount: { width: 44, textAlign: 'right' },
});
