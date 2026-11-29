import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'onPrimary';
type Size = 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  disabled?: boolean;
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  fullWidth?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon,
  fullWidth = false,
  accessibilityHint,
  style,
}: ButtonProps) {
  const theme = useTheme();
  const isDisabled = disabled || loading;

  const palette = (() => {
    if (variant === 'secondary') {
      return {
        background: theme.colors.surface,
        border: theme.colors.border,
        text: theme.colors.text,
        icon: theme.colors.text,
      };
    }
    if (variant === 'ghost') {
      return {
        background: 'transparent',
        border: 'transparent',
        text: theme.colors.primary,
        icon: theme.colors.primary,
      };
    }
    if (variant === 'danger') {
      return {
        background: theme.colors.danger,
        border: theme.colors.danger,
        text: '#FFFFFF',
        icon: '#FFFFFF',
      };
    }
    if (variant === 'onPrimary') {
      return {
        background: 'rgba(255,255,255,0.16)',
        border: 'rgba(255,255,255,0.55)',
        text: '#FFFFFF',
        icon: '#FFFFFF',
      };
    }
    return {
      background: theme.colors.primary,
      border: theme.colors.primary,
      text: theme.colors.onPrimary,
      icon: theme.colors.onPrimary,
    };
  })();

  const handlePress = () => {
    if (isDisabled) return;
    Haptics.selectionAsync().catch(() => undefined);
    onPress();
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: palette.background,
          borderColor: palette.border,
          minHeight: size === 'lg' ? 54 : 48,
          paddingHorizontal: size === 'lg' ? 22 : 16,
          opacity: isDisabled ? 0.5 : pressed ? 0.82 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.99 : 1 }],
        },
        (variant === 'primary' || variant === 'danger') && styles.elevated,
        variant === 'primary' && { shadowColor: theme.colors.primary },
        variant === 'danger' && { shadowColor: theme.colors.danger },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.text} />
      ) : (
        <View style={styles.content}>
          {icon ? <Ionicons name={icon} size={18} color={palette.icon} /> : null}
          <AppText variant="bodyStrong" color={palette.text} numberOfLines={1}>
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  elevated: {
    shadowOpacity: 0.24,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
