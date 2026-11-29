import React from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

type Variant =
  | 'display'
  | 'title'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'bodyStrong'
  | 'small'
  | 'smallStrong'
  | 'tiny'
  | 'hindi'
  | 'quote';

const sizes: Record<
  Variant,
  { fontSize: number; lineHeight: number; fontWeight: TextStyle['fontWeight']; letterSpacing?: number }
> = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.6 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '800', letterSpacing: -0.4 },
  heading: { fontSize: 19, lineHeight: 25, fontWeight: '700', letterSpacing: -0.2 },
  subheading: { fontSize: 16, lineHeight: 22, fontWeight: '700', letterSpacing: -0.1 },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  small: { fontSize: 13.5, lineHeight: 20, fontWeight: '400' },
  smallStrong: { fontSize: 13.5, lineHeight: 20, fontWeight: '700' },
  tiny: { fontSize: 11.5, lineHeight: 16, fontWeight: '600' },
  hindi: { fontSize: 16, lineHeight: 25, fontWeight: '400' },
  quote: { fontSize: 16, lineHeight: 25, fontWeight: '500' },
};

export interface AppTextProps extends TextProps {
  variant?: Variant;
  color?: string;
  align?: TextStyle['textAlign'];
}

export function AppText({ variant = 'body', color, align, style, ...props }: AppTextProps) {
  const theme = useTheme();
  const preset = sizes[variant];
  return (
    <Text
      {...props}
      selectable={props.selectable ?? true}
      style={[
        {
          color: color ?? theme.colors.text,
          fontSize: preset.fontSize,
          lineHeight: preset.lineHeight,
          fontWeight: preset.fontWeight,
          letterSpacing: preset.letterSpacing,
          textAlign: align,
        },
        style,
      ]}
    />
  );
}
