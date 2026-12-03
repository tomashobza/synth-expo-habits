import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { ThemedText } from './ThemedText';

export const HABIT_ICONS = ['📚', '🏃', '💧', '🧘', '🥗', '😴', '✍️', '🎸', '💊', '🧹', '🚭', '🌱'] as const;

export function IconPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (icon: string) => void;
}) {
  const { colors, radius } = useTheme();
  return (
    <View role="radiogroup" aria-label={label} style={styles.row}>
      {HABIT_ICONS.map((icon) => (
        <Pressable
          key={icon}
          role="radio"
          aria-label={icon}
          aria-checked={icon === value}
          // tapping the selected icon clears it
          onPress={() => onChange(icon === value ? '' : icon)}
          style={[
            styles.cell,
            {
              borderRadius: radius.md,
              backgroundColor: icon === value ? colors.surfaceMuted : 'transparent',
              borderColor: icon === value ? colors.primary : colors.border,
            },
          ]}
        >
          <ThemedText style={{ fontSize: 20 }}>{icon}</ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
