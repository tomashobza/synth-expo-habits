import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { Button } from './Button';
import { ThemedText } from './ThemedText';

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  const { spacing } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: spacing(2), paddingVertical: spacing(10) }}>
      <ThemedText variant="title" role="heading">
        {title}
      </ThemedText>
      {body ? (
        <ThemedText variant="muted" style={{ textAlign: 'center' }}>
          {body}
        </ThemedText>
      ) : null}
      {action ? <Button label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}
