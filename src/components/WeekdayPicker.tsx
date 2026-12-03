import { Pressable, StyleSheet, View } from 'react-native';

import type { Weekday } from '@/domain/date/localDate';
import { orderedWeekdays } from '@/domain/heatmap';
import { formatWeekdayShort } from '@/i18n/format';
import { useI18n } from '@/i18n/I18nProvider';
import { useTheme } from '@/theme/ThemeProvider';

import { ThemedText } from './ThemedText';

export function WeekdayPicker({
  label,
  value,
  weekStart,
  onChange,
}: {
  label: string;
  value: readonly Weekday[];
  weekStart: Weekday;
  onChange: (days: Weekday[]) => void;
}) {
  const { colors, radius } = useTheme();
  const { locale } = useI18n();
  const toggle = (d: Weekday) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d]);
  return (
    <View role="group" aria-label={label} style={styles.row}>
      {orderedWeekdays(weekStart).map((d) => {
        const selected = value.includes(d);
        const name = formatWeekdayShort(d, locale);
        return (
          <Pressable
            key={d}
            role="checkbox"
            aria-checked={selected}
            aria-label={name}
            onPress={() => toggle(d)}
            style={[
              styles.day,
              { borderRadius: radius.pill, backgroundColor: selected ? colors.primary : colors.surfaceMuted },
            ]}
          >
            <ThemedText style={{ color: selected ? colors.onPrimary : colors.text, fontSize: 13 }}>{name}</ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  day: { minWidth: 42, height: 36, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
});
