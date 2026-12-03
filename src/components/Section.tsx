import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { Card } from './Card';
import { ThemedText } from './ThemedText';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing(2) }}>
      <ThemedText variant="label" role="heading">
        {title}
      </ThemedText>
      <Card style={{ gap: spacing(3) }}>{children}</Card>
    </View>
  );
}
