export interface ThemeColors {
  background: string;
  surface: string;
  surfaceAlt: string;
  surfaceStrong: string;
  text: string;
  textMuted: string;
  textSoft: string;
  border: string;
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  hindi: string;
  overlay: string;
  shadow: string;
  hero: string;
  heroAlt: string;
  onHero: string;
  heroMuted: string;
}

export interface Theme {
  dark: boolean;
  colors: ThemeColors;
  spacing: (value: number) => number;
  radius: {
    sm: number;
    md: number;
    lg: number;
    xl: number;
    pill: number;
  };
}

const lightColors: ThemeColors = {
  background: '#F6F8FC',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF2F9',
  surfaceStrong: '#E1E8F3',
  text: '#0B1220',
  textMuted: '#4B5B73',
  textSoft: '#64748B',
  border: '#E1E8F2',
  primary: '#4F46E5',
  primaryPressed: '#4338CA',
  primarySoft: '#EEF0FF',
  onPrimary: '#FFFFFF',
  accent: '#F59E0B',
  accentSoft: '#FFF3D6',
  accentText: '#B45309',
  success: '#047857',
  successSoft: '#DEF7EC',
  danger: '#B91C1C',
  dangerSoft: '#FDE8E8',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  hindi: '#B45309',
  overlay: 'rgba(11, 18, 32, 0.5)',
  shadow: '#1E293B',
  hero: '#4338CA',
  heroAlt: '#7C3AED',
  onHero: '#FFFFFF',
  heroMuted: 'rgba(255, 255, 255, 0.82)',
};

const darkColors: ThemeColors = {
  background: '#070B14',
  surface: '#0F172A',
  surfaceAlt: '#162033',
  surfaceStrong: '#1F2C42',
  text: '#F3F6FC',
  textMuted: '#A7B5CA',
  textSoft: '#7C8BA3',
  border: '#22304A',
  primary: '#818CF8',
  primaryPressed: '#A5B4FC',
  primarySoft: '#1B2145',
  onPrimary: '#0B1020',
  accent: '#FBBF24',
  accentSoft: '#3A2A07',
  accentText: '#FBBF24',
  success: '#34D399',
  successSoft: '#0E2F26',
  danger: '#F87171',
  dangerSoft: '#3B1618',
  warning: '#FBBF24',
  warningSoft: '#3A2A07',
  hindi: '#FDBA74',
  overlay: 'rgba(0, 0, 0, 0.65)',
  shadow: '#000000',
  hero: '#3730A3',
  heroAlt: '#6D28D9',
  onHero: '#FFFFFF',
  heroMuted: 'rgba(255, 255, 255, 0.8)',
};

export function createTheme(dark: boolean): Theme {
  return {
    dark,
    colors: dark ? darkColors : lightColors,
    spacing: (value: number) => value,
    radius: { sm: 8, md: 12, lg: 18, xl: 24, pill: 999 },
  };
}
