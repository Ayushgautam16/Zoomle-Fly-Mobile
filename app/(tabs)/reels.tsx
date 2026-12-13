import { Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DARK_THEME, LIGHT_THEME } from '../../src/config/theme';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

function PlaceholderTab({ title }: { title: string }) {
  const systemScheme = useColorScheme();
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const tokens =
    themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark')
      ? DARK_THEME
      : LIGHT_THEME;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.canvas }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ color: tokens.textPrimary, fontSize: 18, fontWeight: '600' }}>{title}</Text>
        <Text style={{ color: tokens.textSecondary, marginTop: 8, textAlign: 'center' }}>
          Phase 2 Route Shell — Implements in Phases 18–19
        </Text>
      </View>
    </SafeAreaView>
  );
}

export default function ReelsTab() {
  return <PlaceholderTab title="M02 Reels" />;
}
