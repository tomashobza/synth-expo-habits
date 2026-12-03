import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { ThemedText } from './ThemedText';

export function IconButton({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors, radius } = useTheme();
  return (
    <Pressable
      role="button"
      aria-label={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.base,
        {
          borderRadius: radius.pill,
          backgroundColor: pressed ? colors.surfaceMuted : 'transparent',
          opacity: disabled ? 0.3 : 1,
        },
      ]}
    >
      <ThemedText style={{ fontSize: 18, color: colors.primary }}>{icon}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
