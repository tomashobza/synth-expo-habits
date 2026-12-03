import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

export function ProgressBar({ value, label, color }: { value: number; label: string; color?: string }) {
  const { colors, radius } = useTheme();
  const clamped = Math.max(0, Math.min(1, value));
  return (
    <View
      accessible
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      style={{ height: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, overflow: 'hidden' }}
    >
      <View style={{ width: `${clamped * 100}%`, height: '100%', backgroundColor: color ?? colors.success }} />
    </View>
  );
}
