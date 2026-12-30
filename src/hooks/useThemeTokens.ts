import { useColorScheme } from 'react-native';
import { DARK_THEME, LIGHT_THEME, type ThemeTokens } from '../config/theme';
import { usePreferencesStore } from '../store/usePreferencesStore';

export function useThemeTokens(): { tokens: ThemeTokens; isDark: boolean } {
  const systemScheme = useColorScheme();
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark');
  return { tokens: isDark ? DARK_THEME : LIGHT_THEME, isDark };
}
