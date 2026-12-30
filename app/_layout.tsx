import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FloatingDalleButton } from '../src/components/FloatingDalleButton';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import type { SupportedLocale } from '../src/localization';
import { apiFetch } from '../src/services/apiClient';
import { useAuthStore } from '../src/store/useAuthStore';
import { usePreferencesStore } from '../src/store/usePreferencesStore';

export default function RootLayout() {
  const { isDark } = useThemeTokens();
  const setUser = useAuthStore((s) => s.setUser);
  const setChecked = useAuthStore((s) => s.setChecked);
  const setLocale = usePreferencesStore((s) => s.setLocale);

  useEffect(() => {
    void apiFetch<{ data: { id: string; handle: string; displayName: string; preferredLanguage: SupportedLocale } }>('/auth/me')
      .then((res) => {
        setUser(res.data);
        setLocale(res.data.preferredLanguage);
      })
      .catch(() => setUser(null))
      .finally(() => setChecked(true));
  }, [setChecked, setLocale, setUser]);

  return (
    <SafeAreaProvider>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }} />
      <FloatingDalleButton bottomOffset={80} />
    </SafeAreaProvider>
  );
}
