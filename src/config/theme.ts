export type ThemeMode = 'system' | 'light' | 'dark';

export interface ThemeTokens {
  mode: 'light' | 'dark';
  canvas: string;
  surface: string;
  elevated: string;
  selectedSurface: string;
  primary: string;
  onPrimary: string;
  textPrimary: string;
  textSecondary: string;
  divider: string;
  success: string;
  danger: string;
  like: string;
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
  radius: {
    media: number;
    control: number;
    sheet: number;
    full: number;
  };
  minTouchTarget: number;
}

/**
 * Pure monochrome Instagram-inspired Light & Dark design system for Zoomlefly.
 * Zero blue chrome — crisp pure black/white surfaces, subtle hairlines, compact rhythm.
 */
export const LIGHT_THEME: ThemeTokens = {
  mode: 'light',
  canvas: '#FFFFFF',
  surface: '#FFFFFF',
  elevated: '#F4F4F5',
  selectedSurface: '#EAEAEA',
  primary: '#0A0A0A',
  onPrimary: '#FFFFFF',
  textPrimary: '#0A0A0A',
  textSecondary: '#737373',
  divider: '#EFEFEF',
  success: '#171717',
  danger: '#DC2626',
  like: '#FF3040',
  spacing: { xs: 2, sm: 6, md: 10, lg: 12, xl: 16 },
  radius: { media: 0, control: 8, sheet: 16, full: 9999 },
  minTouchTarget: 44,
};

export const DARK_THEME: ThemeTokens = {
  mode: 'dark',
  canvas: '#000000',
  surface: '#000000',
  elevated: '#141414',
  selectedSurface: '#222222',
  primary: '#FFFFFF',
  onPrimary: '#000000',
  textPrimary: '#FFFFFF',
  textSecondary: '#A3A3A3',
  divider: '#1C1C1C',
  success: '#E5E5E5',
  danger: '#EF4444',
  like: '#FF3040',
  spacing: { xs: 2, sm: 6, md: 10, lg: 12, xl: 16 },
  radius: { media: 0, control: 8, sheet: 16, full: 9999 },
  minTouchTarget: 44,
};
