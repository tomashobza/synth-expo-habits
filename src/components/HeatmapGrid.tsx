import { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import type { LocalDate, Weekday } from '@/domain/date/localDate';
import { orderedWeekdays, type Heatmap, type HeatLevel } from '@/domain/heatmap';
import { formatMediumDate, formatMonthShort, formatWeekdayNarrow } from '@/i18n/format';
import { useI18n } from '@/i18n/I18nProvider';
import { useTheme } from '@/theme/ThemeProvider';

import { ThemedText } from './ThemedText';

const CELL = 14;
const GAP = 3;

export function HeatmapGrid({
  heatmap,
  weekStart,
  selected,
  onSelect,
}: {
  heatmap: Heatmap;
  weekStart: Weekday;
  selected: LocalDate | null;
  onSelect: (date: LocalDate) => void;
}) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const scroll = useRef<ScrollViewInstance>(null);
  const labels = new Map(heatmap.monthStarts.map((m) => [m.weekIndex, formatMonthShort(m.month, locale)]));

  return (
    <View style={styles.wrap}>
      <View style={[styles.weekdays, { marginTop: CELL + GAP }]}>
        {orderedWeekdays(weekStart).map((d) => (
          <ThemedText key={d} variant="small" style={styles.weekdayLabel}>
            {formatWeekdayNarrow(d, locale)}
          </ThemedText>
        ))}
      </View>
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        // the newest weeks are on the right; start there
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      >
        <View style={{ flexDirection: 'row', gap: GAP }}>
          {heatmap.weeks.map((week, w) => (
            <View key={week[0]!.date} style={{ gap: GAP }}>
              <ThemedText variant="small" numberOfLines={1} style={styles.monthLabel}>
                {labels.get(w) ?? ''}
              </ThemedText>
              {week.map((cell) => (
                <Pressable
                  key={cell.date}
                  role="button"
                  disabled={!cell.inRange}
                  aria-label={t('calendar.cellLabel', {
                    date: formatMediumDate(cell.date, locale),
                    completed: cell.completed,
                    due: cell.due,
                  })}
                  aria-selected={cell.date === selected}
                  onPress={() => onSelect(cell.date)}
                  style={[
                    styles.cell,
                    {
                      backgroundColor: cell.inRange ? colors.heat[cell.level] : 'transparent',
                      borderColor: cell.date === selected ? colors.text : 'transparent',
                    },
                  ]}
                />
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

export function HeatLegend() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const levels: HeatLevel[] = [0, 1, 2, 3, 4];
  return (
    <View style={styles.legend}>
      <ThemedText variant="small">{t('calendar.less')}</ThemedText>
      {levels.map((l) => (
        <View key={l} style={[styles.cell, { backgroundColor: colors.heat[l] }]} />
      ))}
      <ThemedText variant="small">{t('calendar.more')}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', gap: 6 },
  weekdays: { gap: GAP },
  weekdayLabel: { height: CELL, lineHeight: CELL, fontSize: 10 },
  monthLabel: { height: CELL, width: CELL, fontSize: 10, overflow: 'visible' },
  cell: { width: CELL, height: CELL, borderRadius: 3, borderWidth: 1 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 4, justifyContent: 'flex-end' },
});
