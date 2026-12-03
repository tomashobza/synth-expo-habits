import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { ThemedText } from './ThemedText';

interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  hint?: string;
  error?: string | null;
}

export function TextField({ label, hint, error, multiline, ...rest }: TextFieldProps) {
  const { colors, radius, spacing, font } = useTheme();
  return (
    <View style={{ gap: spacing(1) }}>
      <ThemedText variant="label">{label}</ThemedText>
      <TextInput
        aria-label={label}
        aria-invalid={!!error}
        placeholderTextColor={colors.textMuted}
        multiline={multiline}
        style={[
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing(3),
            fontSize: font.body,
            minHeight: multiline ? 96 : 44,
            textAlignVertical: multiline ? 'top' : 'center',
          },
        ]}
        {...rest}
      />
      {error ? (
        <ThemedText variant="error" role="alert">
          {error}
        </ThemedText>
      ) : hint ? (
        <ThemedText variant="small">{hint}</ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ input: { borderWidth: 1, paddingVertical: 10 } });
