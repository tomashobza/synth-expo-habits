import { Text, type TextProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

type Variant = 'body' | 'muted' | 'small' | 'title' | 'display' | 'label' | 'error';

export function ThemedText({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  const { colors, font } = useTheme();
  const variants = {
    body: { fontSize: font.body, color: colors.text },
    muted: { fontSize: font.body, color: colors.textMuted },
    small: { fontSize: font.small, color: colors.textMuted },
    title: { fontSize: font.title, color: colors.text, fontWeight: '600' as const },
    display: { fontSize: font.display, color: colors.text, fontWeight: '700' as const },
    label: {
      fontSize: font.small,
      color: colors.textMuted,
      fontWeight: '600' as const,
      textTransform: 'uppercase' as const,
    },
    error: { fontSize: font.small, color: colors.danger },
  };
  return <Text style={[variants[variant], style]} {...rest} />;
}
