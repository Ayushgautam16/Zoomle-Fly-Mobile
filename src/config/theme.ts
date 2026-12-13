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

export const LIGHT_THEME: ThemeTokens = {
  mode: 'light',
  canvas: '#F6F8FB',
  surface: '#FFFFFF',
  elevated: '#FFFFFF',
  selectedSurface: '#EAF1FF',
  primary: '#1756D1',
  onPrimary: '#FFFFFF',
  textPrimary: '#111827',
  textSecondary: '#526175',
  divider: '#E3E8EF',
  success: '#087451',
  danger: '#B42318',
  spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 },
  radius: { media: 0, control: 8, sheet: 16, full: 9999 },
  minTouchTarget: 48,
};

export const DARK_THEME: ThemeTokens = {
  mode: 'dark',
  canvas: '#0F1419',
  surface: '#161D26',
  elevated: '#1E2733',
  selectedSurface: '#172554',
  primary: '#3B82F6',
  onPrimary: '#F7F9FC',
  textPrimary: '#F7F9FC',
  textSecondary: '#94A3B8',
  divider: '#273244',
  success: '#10B981',
  danger: '#EF4444',
  spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 },
  radius: { media: 0, control: 8, sheet: 16, full: 9999 },
  minTouchTarget: 48,
};
