import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { FloatingDalleButton } from '../src/components/FloatingDalleButton';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import type { SupportedLocale } from '../src/localization';
import { saveAuthTokens } from '../src/security/secureStorage';
import { apiFetch } from '../src/services/apiClient';
import { useAuthStore } from '../src/store/useAuthStore';
import { usePreferencesStore } from '../src/store/usePreferencesStore';

interface SessionIdentity {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl?: string | null;
  preferredLanguage: SupportedLocale;
}

/**
 * Root shell for Zoomlefly.
 * When EXPO_PUBLIC_DEMO_AUTO_LOGIN === 'true' (local UAT demo only), automatically requests
 * a server-signed demo session from POST /auth/demo-session (strictly disabled in production).
 * Zero passwords or secrets are ever embedded in the client bundle.
 */
function RootNavigator() {
  const { tokens, isDark } = useThemeTokens();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const hideZoraFab =
    pathname.startsWith('/post/') ||
    pathname.startsWith('/stories') ||
    pathname.startsWith('/messages');
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: tokens.canvas },
          animation: 'slide_from_right',
          animationDuration: 220,
          gestureEnabled: true,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="stories" options={{ animation: 'fade_from_bottom', presentation: 'fullScreenModal' }} />
        <Stack.Screen name="search" options={{ animation: 'fade' }} />
      </Stack>
      <FloatingDalleButton bottomOffset={insets.bottom + 62} hideFab={hideZoraFab} />
    </>
  );
}

export default function RootLayout() {
  const setUser = useAuthStore((s) => s.setUser);
  const setChecked = useAuthStore((s) => s.setChecked);
  const setLocale = usePreferencesStore((s) => s.setLocale);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const res = await apiFetch<{ data: SessionIdentity }>('/auth/me');
        if (!active) return;
        setUser(res.data);
        setLocale(res.data.preferredLanguage);
      } catch {
        // Optional UAT one-tap auto-login (server enforces DEMO_AUTO_LOGIN_ENABLED=true & non-production)
        if (__DEV__ || process.env.EXPO_PUBLIC_DEMO_AUTO_LOGIN === 'true') {
          try {
            const demo = await apiFetch<{
              data: { accessToken: string; refreshToken: string; user: SessionIdentity };
            }>('/auth/demo-session', { method: 'POST' });
            await saveAuthTokens(demo.data.accessToken, demo.data.refreshToken);
            if (!active) return;
            setUser(demo.data.user);
            setLocale(demo.data.user.preferredLanguage);
          } catch {
            if (active) setUser(null);
          }
        } else if (active) {
          setUser(null);
        }
      } finally {
        if (active) setChecked(true);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [setChecked, setLocale, setUser]);

  return (
    <SafeAreaProvider>
      <RootNavigator />
    </SafeAreaProvider>
  );
}
