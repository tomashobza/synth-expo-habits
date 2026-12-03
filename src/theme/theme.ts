import type { HabitColor } from '@/domain/habit';
import type { HeatLevel } from '@/domain/heatmap';

export type ColorScheme = 'light' | 'dark';

export interface Theme {
  scheme: ColorScheme;
  colors: {
    background: string;
    surface: string;
    surfaceMuted: string;
    border: string;
    text: string;
    textMuted: string;
    primary: string;
    onPrimary: string;
    danger: string;
    success: string;
    heat: Record<HeatLevel, string>;
  };
  habit: Record<HabitColor, string>;
  spacing: (n: number) => number;
  radius: { sm: number; md: number; lg: number; pill: number };
  font: { small: number; body: number; title: number; display: number };
}

const base = {
  spacing: (n: number) => n * 4,
  radius: { sm: 6, md: 10, lg: 16, pill: 999 },
  font: { small: 13, body: 16, title: 20, display: 28 },
};

export const lightTheme: Theme = {
  ...base,
  scheme: 'light',
  colors: {
    background: '#F6F7F9',
    surface: '#FFFFFF',
    surfaceMuted: '#EEF0F3',
    border: '#D9DDE3',
    text: '#14171C',
    textMuted: '#5D6672',
    primary: '#2F6FEB',
    onPrimary: '#FFFFFF',
    danger: '#C9372C',
    success: '#1F8A4C',
    heat: { 0: '#E4E7EC', 1: '#C6E9D3', 2: '#8ED3A8', 3: '#45B072', 4: '#1F8A4C' },
  },
  habit: {
    blue: '#2F6FEB',
    green: '#1F8A4C',
    orange: '#D9730D',
    purple: '#7A4FD6',
    red: '#C9372C',
    teal: '#0F8B8D',
    pink: '#C2387D',
    yellow: '#B58A00',
  },
};

export const darkTheme: Theme = {
  ...base,
  scheme: 'dark',
  colors: {
    background: '#0F1115',
    surface: '#181B21',
    surfaceMuted: '#22262E',
    border: '#2E333C',
    text: '#ECEFF3',
    textMuted: '#9AA3AF',
    primary: '#6C9BFF',
    onPrimary: '#0F1115',
    danger: '#FF6B5E',
    success: '#4CC98A',
    heat: { 0: '#22262E', 1: '#1C4430', 2: '#22693F', 3: '#2F9A5B', 4: '#4CC98A' },
  },
  habit: {
    blue: '#6C9BFF',
    green: '#4CC98A',
    orange: '#FF9F4A',
    purple: '#A98BFF',
    red: '#FF6B5E',
    teal: '#3CC6C8',
    pink: '#F07AB5',
    yellow: '#E8C547',
  },
};

export function resolveScheme(preference: 'system' | ColorScheme, system: ColorScheme | null | undefined): ColorScheme {
  return preference === 'system' ? (system ?? 'light') : preference;
}
