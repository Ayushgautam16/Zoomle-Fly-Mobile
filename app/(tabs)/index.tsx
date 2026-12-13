import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DARK_THEME, LIGHT_THEME } from '../../src/config/theme';
import { MOBILE_STRINGS, type SupportedLocale } from '../../src/localization';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

export default function HomeScreen() {
  const systemScheme = useColorScheme();
  const { themeMode, locale, setThemeMode, setLocale } = usePreferencesStore();
  const t = MOBILE_STRINGS[locale];
  const tokens =
    themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark')
      ? DARK_THEME
      : LIGHT_THEME;

  const locales: SupportedLocale[] = ['en', 'hi', 'ne'];

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]} edges={['top']}>
      {/* M01 Top Header */}
      <View
        style={[
          styles.header,
          { backgroundColor: tokens.surface, borderBottomColor: tokens.divider },
        ]}
      >
        <Text style={[styles.brand, { color: tokens.textPrimary }]}>{t.brand}</Text>
        <View style={styles.headerActions}>
          <Pressable
            accessibilityLabel="Search"
            style={styles.iconBtn}
            onPress={() => {}}
          >
            <Ionicons name="search-outline" size={22} color={tokens.textPrimary} />
          </Pressable>
          <Pressable
            accessibilityLabel="Notifications"
            style={styles.iconBtn}
            onPress={() => {}}
          >
            <Ionicons name="notifications-outline" size={22} color={tokens.textPrimary} />
          </Pressable>
          <Pressable
            accessibilityLabel="Messages"
            style={styles.iconBtn}
            onPress={() => {}}
          >
            <Ionicons name="chatbubble-outline" size={22} color={tokens.textPrimary} />
          </Pressable>
        </View>
      </View>

      <ScrollView>
        {/* Temporary Phase 2 Theme & Language Verification Strip */}
        <View
          style={[
            styles.devStrip,
            { backgroundColor: tokens.surface, borderBottomColor: tokens.divider },
          ]}
        >
          <Text style={{ color: tokens.textSecondary, fontSize: 12, marginBottom: 8 }}>
            {t.phaseNotice}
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

        {/* Stories Strip */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ backgroundColor: tokens.surface, borderBottomWidth: 1, borderBottomColor: tokens.divider }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12, gap: 14 }}
        >
          {[t.yourStory, 'Anisha', 'Aarav', 'Priya', 'Bikash'].map((name, idx) => (
            <View key={name} style={{ alignItems: 'center', width: 64 }}>
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 9999,
                  borderWidth: idx > 0 && idx < 4 ? 2 : 1,
                  borderColor: idx > 0 && idx < 4 ? tokens.primary : tokens.divider,
                  backgroundColor: tokens.canvas,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: tokens.textSecondary, fontWeight: '600' }}>{name[0]}</Text>
              </View>
              <Text numberOfLines={1} style={{ marginTop: 4, fontSize: 12, color: tokens.textSecondary }}>
                {name}
              </Text>
            </View>
          ))}
        </ScrollView>

        {/* M01 Sample Feed Post (0px Rectangular Media + 1px Hairline Divider) */}
        <View
          style={{
            backgroundColor: tokens.surface,
            borderBottomWidth: 1,
            borderBottomColor: tokens.divider,
          }}
        >
          <View style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
            <Text style={{ color: tokens.textPrimary, fontSize: 15, fontWeight: '600' }}>
              Anisha Shrestha
            </Text>
            <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>
              Pokhara, Nepal · 2h
            </Text>
          </View>
          <View
            style={{
              height: 240,
              backgroundColor: tokens.selectedSurface,
              borderRadius: tokens.radius.media,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: tokens.primary, fontWeight: '500' }}>
              0px Immersive Media Frame
            </Text>
          </View>
          <View style={{ padding: 16 }}>
            <Text style={{ color: tokens.textPrimary, fontSize: 16, lineHeight: 24 }}>
              We got there before the boats left the shore.
            </Text>
          </View>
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
  iconBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  devStrip: { padding: 16, borderBottomWidth: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
  },
});
