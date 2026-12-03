import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { ThemedText } from './ThemedText';

export function CheckButton({
  checked,
  color,
  label,
  onPress,
}: {
  checked: boolean;
  color: string;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onPress={onPress}
      hitSlop={6}
      style={[styles.box, { borderColor: color, backgroundColor: checked ? color : 'transparent' }]}
    >
      {checked ? <ThemedText style={{ color: colors.onPrimary, fontWeight: '700' }}>✓</ThemedText> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
