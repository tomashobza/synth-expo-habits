import { Pressable, StyleSheet, View } from 'react-native';

import { toParts, type LocalDate, type Weekday } from '@/domain/date/localDate';
import { monthGrid, orderedWeekdays } from '@/domain/heatmap';
import { formatMediumDate, formatMonthYear, formatWeekdayNarrow } from '@/i18n/format';
import { useI18n } from '@/i18n/I18nProvider';
import { useTheme } from '@/theme/ThemeProvider';

import { IconButton } from './IconButton';
import { ThemedText } from './ThemedText';

export function MonthCalendar({
  year,
  month,
  weekStart,
  today,
  done,
  color,
  isScheduled,
  onPressDay,
  onChangeMonth,
}: {
  year: number;
  month: number;
  weekStart: Weekday;
  today: LocalDate;
  done: ReadonlySet<LocalDate>;
  color: string;
  isScheduled: (date: LocalDate) => boolean;
  onPressDay: (date: LocalDate) => void;
  onChangeMonth: (delta: -1 | 1) => void;
}) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const grid = monthGrid(year, month, weekStart);
  const { year: ty, month: tm } = toParts(today);
  const isCurrentOrFuture = year > ty || (year === ty && month >= tm);

  return (
    <View style={{ gap: 8 }}>
      <View style={styles.header}>
        <IconButton icon="‹" label={t('detail.previousMonth')} onPress={() => onChangeMonth(-1)} />
        <ThemedText variant="title" role="heading">
          {formatMonthYear(year, month, locale)}
        </ThemedText>
        <IconButton
          icon="›"
          label={t('detail.nextMonth')}
          disabled={isCurrentOrFuture}
          onPress={() => onChangeMonth(1)}
        />
      </View>
      <View style={styles.row}>
        {orderedWeekdays(weekStart).map((d) => (
          <ThemedText key={d} variant="small" style={styles.headCell}>
            {formatWeekdayNarrow(d, locale)}
          </ThemedText>
        ))}
      </View>
      {grid.rows.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((date, j) => {
            if (!date) return <View key={j} style={styles.cell} />;
            const isDone = done.has(date);
            const scheduled = isScheduled(date);
            return (
              <Pressable
                key={date}
                role="checkbox"
                aria-checked={isDone}
                aria-label={t('detail.dayLabel', {
                  date: formatMediumDate(date, locale),
                  state: t(isDone ? 'detail.dayDone' : 'detail.dayNotDone'),
                })}
                onPress={() => onPressDay(date)}
                style={styles.cell}
              >
                <View
                  style={[
                    styles.dot,
                    {
                      backgroundColor: isDone ? color : 'transparent',
                      borderColor: date === today ? colors.text : scheduled ? color : 'transparent',
                      opacity: date > today ? 0.4 : 1,
                    },
                  ]}
                >
                  <ThemedText
                    style={{
                      color: isDone ? colors.onPrimary : scheduled ? colors.text : colors.textMuted,
                      fontSize: 14,
                    }}
                  >
                    {toParts(date).day}
                  </ThemedText>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row' },
  headCell: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
