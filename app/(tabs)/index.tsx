import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DARK_THEME, LIGHT_THEME } from '../../src/config/theme';
import { MOBILE_STRINGS, type SupportedLocale } from '../../src/localization';
import { apiFetch } from '../../src/services/apiClient';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

export default function HomeScreen() {
  const systemScheme = useColorScheme();
  const { themeMode, locale, setThemeMode, setLocale } = usePreferencesStore();
  const [signedInHandle, setSignedInHandle] = useState<string | null>(null);
  const t = MOBILE_STRINGS[locale];
  const tokens =
    themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark')
      ? DARK_THEME
      : LIGHT_THEME;

  const locales: SupportedLocale[] = ['en', 'hi', 'ne'];

  useEffect(() => {
    const checkSession = async () => {
      try {
        const res = await apiFetch<{ data: { handle: string; preferredLanguage: SupportedLocale } }>('/auth/me');
        setSignedInHandle(res.data.handle);
        setLocale(res.data.preferredLanguage);
      } catch {
        setSignedInHandle(null);
      }
    };
    void checkSession();
  }, [setLocale]);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]} edges={['top']}>
      <View
        style={[
          styles.header,
          { backgroundColor: tokens.surface, borderBottomColor: tokens.divider },
        ]}
      >
        <Text style={[styles.brand, { color: tokens.textPrimary }]}>{t.brand}</Text>
        <View style={styles.headerActions}>
          <Pressable
            accessibilityLabel="Account"
            style={styles.iconBtn}
            onPress={() => router.push(signedInHandle ? '/(tabs)/profile' : '/(auth)/login')}
          >
            <Ionicons name="person-circle-outline" size={24} color={tokens.textPrimary} />
          </Pressable>
        </View>
      </View>

      <ScrollView>
        <View
          style={[
            styles.devStrip,
            { backgroundColor: tokens.surface, borderBottomColor: tokens.divider },
          ]}
        >
          <Text style={{ color: tokens.textSecondary, fontSize: 12, marginBottom: 8 }}>
            {signedInHandle ? `Signed in as @${signedInHandle}` : 'Signed out — tap below to sign in'}
          </Text>
          <View style={styles.chipRow}>
            {(['light', 'dark', 'system'] as const).map((mode) => {
              const active = themeMode === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => setThemeMode(mode)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? tokens.selectedSurface : tokens.surface,
                      borderColor: tokens.divider,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? tokens.primary : tokens.textSecondary,
                      fontWeight: '500',
                      fontSize: 13,
                    }}
                  >
                    {mode.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
            {locales.map((code) => {
              const active = locale === code;
              return (
                <Pressable
                  key={code}
                  onPress={() => setLocale(code)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? tokens.selectedSurface : tokens.surface,
                      borderColor: tokens.divider,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? tokens.primary : tokens.textSecondary,
                      fontWeight: '500',
                      fontSize: 13,
                    }}
                  >
                    {code.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ padding: 16, gap: 12 }}>
          <Pressable
            onPress={() => router.push(signedInHandle ? '/(tabs)/profile' : '/(auth)/login')}
            style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 15 }}>
              {signedInHandle ? 'Open Profile & Privacy' : 'Sign In / Register'}
            </Text>
          </Pressable>
          <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>
            Social Feed, Stories, Reels, Messaging, Communities, LMS, Events, Challenges, and Dalle AI connect in Phases 4–12.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    minHeight: 56,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { fontSize: 20, fontWeight: '700' },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  devStrip: { padding: 16, borderBottomWidth: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, justifyContent: 'center' },
  primaryBtn: { minHeight: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
