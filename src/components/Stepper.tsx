import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { IconButton } from './IconButton';
import { ThemedText } from './ThemedText';

export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  decreaseLabel,
  increaseLabel,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  decreaseLabel: string;
  increaseLabel: string;
}) {
  const { spacing } = useTheme();
  return (
    <View
      role="spinbutton"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      style={[styles.row, { gap: spacing(3) }]}
    >
      <IconButton
        icon="−"
        label={decreaseLabel}
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - 1))}
      />
      <ThemedText variant="title" style={styles.value}>
        {value}
      </ThemedText>
      <IconButton
        icon="+"
        label={increaseLabel}
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + 1))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  value: { minWidth: 24, textAlign: 'center' },
});
