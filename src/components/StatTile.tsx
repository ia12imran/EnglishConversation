import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { Card } from './Card';

export function StatTile({
  label,
  value,
  icon,
  tone = 'primary',
  style,
}: {
  label: string;
  value: string | number;
  icon: keyof typeof Ionicons.glyphMap;
  tone?: 'primary' | 'accent' | 'success' | 'danger';
  style?: ViewStyle;
}) {
  const theme = useTheme();
  const color =
    tone === 'accent'
      ? theme.colors.accent
      : tone === 'success'
        ? theme.colors.success
        : tone === 'danger'
          ? theme.colors.danger
          : theme.colors.primary;
  const soft =
    tone === 'accent'
      ? theme.colors.accentSoft
      : tone === 'success'
        ? theme.colors.successSoft
        : tone === 'danger'
          ? theme.colors.dangerSoft
          : theme.colors.primarySoft;

  return (
    <Card style={[styles.card, style]} padded={false}>
      <View style={[styles.icon, { backgroundColor: soft }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <View style={styles.text}>
        <AppText variant="heading">{value}</AppText>
        <AppText variant="tiny" color={theme.colors.textMuted} numberOfLines={1}>
          {label}
        </AppText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 140,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: 1,
  },
});
