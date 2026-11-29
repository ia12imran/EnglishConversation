import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

/**
 * Soft, layered circles that give flat cards a premium gradient-like feel
 * without pulling in a gradient dependency.
 */
export function HeroBackdrop({ style }: { style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, style]}>
      <View
        style={[
          styles.circle,
          {
            width: 230,
            height: 230,
            borderRadius: 115,
            right: -70,
            top: -110,
            backgroundColor: theme.colors.heroAlt,
            opacity: 0.65,
          },
        ]}
      />
      <View
        style={[
          styles.circle,
          {
            width: 160,
            height: 160,
            borderRadius: 80,
            left: -55,
            bottom: -85,
            backgroundColor: theme.colors.accent,
            opacity: 0.28,
          },
        ]}
      />
      <View
        style={[
          styles.circle,
          {
            width: 84,
            height: 84,
            borderRadius: 42,
            right: 72,
            bottom: -28,
            backgroundColor: theme.colors.onHero,
            opacity: 0.1,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  circle: { position: 'absolute' },
});
