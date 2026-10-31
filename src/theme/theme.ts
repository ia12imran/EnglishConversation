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
  success: string;
  successSoft: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  hindi: string;
  overlay: string;
  shadow: string;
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
  background: '#F4F7FA',
  surface: '#FFFFFF',
  surfaceAlt: '#EDF2F6',
  surfaceStrong: '#E2EAF0',
  text: '#0F172A',
  textMuted: '#526174',
  textSoft: '#788699',
  border: '#DDE5EC',
  primary: '#0F766E',
  primaryPressed: '#0B5C56',
  primarySoft: '#D9F1ED',
  onPrimary: '#FFFFFF',
  accent: '#C2670A',
  accentSoft: '#FFF0D6',
  success: '#15803D',
  successSoft: '#DCFCE7',
  danger: '#B42318',
  dangerSoft: '#FEE4E2',
  warning: '#A15C07',
  warningSoft: '#FEF0C7',
  hindi: '#9A3412',
  overlay: 'rgba(15, 23, 42, 0.45)',
  shadow: '#0F172A',
};

const darkColors: ThemeColors = {
  background: '#080E1A',
  surface: '#111A2B',
  surfaceAlt: '#162235',
  surfaceStrong: '#1E2D43',
  text: '#F2F6FB',
  textMuted: '#AAB7C8',
  textSoft: '#7F8DA1',
  border: '#26364E',
  primary: '#2DD4BF',
  primaryPressed: '#5EEAD4',
  primarySoft: '#103B37',
  onPrimary: '#042F2B',
  accent: '#F5B94A',
  accentSoft: '#3B2A0C',
  success: '#4ADE80',
  successSoft: '#12351F',
  danger: '#F97066',
  dangerSoft: '#3B1715',
  warning: '#FDB022',
  warningSoft: '#3A2808',
  hindi: '#FDBA74',
  overlay: 'rgba(0, 0, 0, 0.6)',
  shadow: '#000000',
};

export function createTheme(dark: boolean): Theme {
  return {
    dark,
    colors: dark ? darkColors : lightColors,
    spacing: (value: number) => value,
    radius: { sm: 8, md: 12, lg: 18, xl: 24, pill: 999 },
  };
}
