import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { usePreferencesStore } from '../src/store/usePreferencesStore';

export default function RootLayout() {
  const systemScheme = useColorScheme();
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const resolvedDark = themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark');

  return (
    <SafeAreaProvider>
      <StatusBar style={resolvedDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }} />
    </SafeAreaProvider>
  );
}
