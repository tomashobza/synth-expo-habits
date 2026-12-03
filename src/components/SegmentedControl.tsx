import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { ThemedText } from './ThemedText';

export interface Segment<T extends string | number> {
  value: T;
  label: string;
}

export function SegmentedControl<T extends string | number>({
  label,
  segments,
  value,
  onChange,
}: {
  label: string;
  segments: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View
      role="radiogroup"
      aria-label={label}
      style={[styles.row, { backgroundColor: colors.surfaceMuted, borderRadius: radius.md }]}
    >
      {segments.map((s) => {
        const selected = s.value === value;
        return (
          <Pressable
            key={String(s.value)}
            role="radio"
            aria-checked={selected}
            aria-label={s.label}
            onPress={() => onChange(s.value)}
            style={[
              styles.segment,
              {
                borderRadius: radius.sm,
                margin: spacing(0.5),
                backgroundColor: selected ? colors.surface : 'transparent',
              },
            ]}
          >
            <ThemedText
              style={{ fontWeight: selected ? '600' : '400', color: selected ? colors.text : colors.textMuted }}
            >
              {s.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  segment: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
});
