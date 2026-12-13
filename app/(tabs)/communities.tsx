import { Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DARK_THEME, LIGHT_THEME } from '../../src/config/theme';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

export default function CommunitiesTab() {
  const systemScheme = useColorScheme();
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const tokens =
    themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark')
      ? DARK_THEME
      : LIGHT_THEME;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.canvas }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ color: tokens.textPrimary, fontSize: 18, fontWeight: '600' }}>
          M04 Communities
        </Text>
      </View>
    </SafeAreaView>
  );
}
