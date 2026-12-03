import { Pressable, StyleSheet, View } from 'react-native';

import { HABIT_COLORS, type HabitColor } from '@/domain/habit';
import { useTheme } from '@/theme/ThemeProvider';

export function ColorPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: HabitColor;
  onChange: (c: HabitColor) => void;
}) {
  const theme = useTheme();
  return (
    <View role="radiogroup" aria-label={label} style={styles.row}>
      {HABIT_COLORS.map((c) => (
        <Pressable
          key={c}
          role="radio"
          aria-label={c}
          aria-checked={c === value}
          onPress={() => onChange(c)}
          style={[
            styles.swatch,
            {
              backgroundColor: theme.habit[c],
              borderColor: c === value ? theme.colors.text : 'transparent',
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { width: 34, height: 34, borderRadius: 17, borderWidth: 3 },
});
