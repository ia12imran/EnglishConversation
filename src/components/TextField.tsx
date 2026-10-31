import React from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  minHeight?: number;
  style?: StyleProp<TextStyle>;
}

export function TextField({ label, hint, error, required, minHeight, style, ...props }: TextFieldProps) {
  const theme = useTheme();
  return (
    <View style={styles.wrapper}>
      {label ? (
        <AppText variant="smallStrong" style={styles.label}>
          {label}
          {required ? <AppText color={theme.colors.danger}> *</AppText> : null}
        </AppText>
      ) : null}
      <TextInput
        {...props}
        accessibilityLabel={label ?? props.placeholder}
        placeholderTextColor={theme.colors.textSoft}
        selectionColor={theme.colors.primary}
        style={[
          styles.input,
          {
            backgroundColor: theme.colors.surface,
            borderColor: error ? theme.colors.danger : theme.colors.border,
            color: theme.colors.text,
            minHeight: minHeight ?? (props.multiline ? 110 : 50),
            textAlignVertical: props.multiline ? 'top' : 'center',
            paddingTop: props.multiline ? 12 : undefined,
          },
          style,
        ]}
      />
      {error ? (
        <AppText variant="small" color={theme.colors.danger} style={styles.helper}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="small" color={theme.colors.textMuted} style={styles.helper}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  label: {
    marginLeft: 2,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 16,
    lineHeight: 23,
  },
  helper: {
    marginLeft: 2,
  },
});
