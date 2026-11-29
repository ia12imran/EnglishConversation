import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  tone?: 'default' | 'success' | 'danger' | 'warning';
  accessibilityLabel?: string;
}

export function Chip({ label, selected = false, onPress, icon, tone = 'default', accessibilityLabel }: ChipProps) {
  const theme = useTheme();
  const toneColor =
    tone === 'success'
      ? theme.colors.success
      : tone === 'danger'
        ? theme.colors.danger
        : tone === 'warning'
          ? theme.colors.warning
          : theme.colors.primary;

  const content = (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
          borderColor: selected ? theme.colors.primary : theme.colors.border,
          shadowColor: theme.colors.shadow,
          shadowOpacity: selected && !theme.dark ? 0.14 : 0,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 },
        },
      ]}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={14}
          color={selected ? theme.colors.onPrimary : theme.colors.textMuted}
        />
      ) : null}
      <AppText
        variant="smallStrong"
        color={
          selected
            ? theme.colors.onPrimary
            : tone === 'default'
              ? theme.colors.textMuted
              : toneColor
        }
      >
        {label}
      </AppText>
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
