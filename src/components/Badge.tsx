import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

const toneMap = {
  neutral: { bg: 'surfaceAlt', text: 'textMuted' },
  primary: { bg: 'primarySoft', text: 'primary' },
  success: { bg: 'successSoft', text: 'success' },
  warning: { bg: 'warningSoft', text: 'warning' },
  danger: { bg: 'dangerSoft', text: 'danger' },
} as const;

export function Badge({
  label,
  tone = 'neutral',
  icon,
  style,
}: {
  label: string;
  tone?: Tone;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
}) {
  const theme = useTheme();
  const selected = toneMap[tone];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: theme.colors[selected.bg] },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={12} color={theme.colors[selected.text]} /> : null}
      <AppText variant="tiny" color={theme.colors[selected.text]}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
});
