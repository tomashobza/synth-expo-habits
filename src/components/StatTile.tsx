import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { ThemedText } from './ThemedText';

export function StatTile({ label, value }: { label: string; value: string }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View
      accessible
      aria-label={`${label}: ${value}`}
      style={[
        styles.tile,
        { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md, padding: spacing(3) },
      ]}
    >
      <ThemedText variant="small">{label}</ThemedText>
      <ThemedText variant="title">{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({ tile: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, gap: 4 } });
