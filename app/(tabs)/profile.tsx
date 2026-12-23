import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DARK_THEME, LIGHT_THEME } from '../../src/config/theme';
import type { SupportedLocale } from '../../src/localization';
import { clearAuthTokens } from '../../src/security/secureStorage';
import { apiFetch, MobileApiError } from '../../src/services/apiClient';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

interface UserMe {
  id: string;
  email: string | null;
  emailVerifiedAt: string | null;
  preferredLanguage: SupportedLocale;
  profile: {
    handle: string;
    displayName: string;
    bio: string | null;
    followersCount: number;
    followingCount: number;
    postsCount: number;
  } | null;
  privacySettings: {
    isPrivate: boolean;
    showOnlineStatus: boolean;
  } | null;
}

export default function ProfileTab() {
  const systemScheme = useColorScheme();
  const { themeMode, locale, setThemeMode, setLocale } = usePreferencesStore();
  const tokens =
    themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark')
      ? DARK_THEME
      : LIGHT_THEME;

  const [me, setMe] = useState<UserMe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiFetch<{ data: UserMe }>('/users/me');
        setMe(res.data);
        setLocale(res.data.preferredLanguage);
      } catch (err) {
        if (err instanceof MobileApiError && err.status === 401) {
          setMe(null);
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load profile');
        }
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [setLocale]);

  const togglePrivate = async (isPrivate: boolean) => {
    if (!me) return;
    try {
      await apiFetch('/users/me/privacy', {
        method: 'PATCH',
        body: JSON.stringify({ isPrivate }),
      });
      setMe({
        ...me,
        privacySettings: {
          isPrivate,
          showOnlineStatus: me.privacySettings?.showOnlineStatus ?? true,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update privacy');
    }
  };

  const changeLocale = async (next: SupportedLocale) => {
    setLocale(next);
    if (me) {
      try {
        await apiFetch('/users/me/preferences', {
          method: 'PATCH',
          body: JSON.stringify({ preferredLanguage: next }),
        });
      } catch {
        // Ignore transient sync error
      }
    }
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      await clearAuthTokens();
      setMe(null);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <ScrollView contentContainerStyle={styles.container}>
        {loading && <ActivityIndicator color={tokens.primary} />}
        {error && <Text style={{ color: '#DC2626', fontSize: 13 }}>{error}</Text>}

        {!loading && !me && (
          <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
            <Text style={[styles.heading, { color: tokens.textPrimary }]}>You are signed out</Text>
            <Pressable
              onPress={() => router.push('/(auth)/login')}
              style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}
            >
              <Text style={styles.primaryBtnText}>Sign In</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/(auth)/register')}
              style={[styles.secondaryBtn, { borderColor: tokens.divider }]}
            >
              <Text style={{ color: tokens.textPrimary, fontWeight: '600' }}>Create Account</Text>
            </Pressable>
          </View>
        )}

        {me && (
          <>
            <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
              <Text style={[styles.heading, { color: tokens.textPrimary }]}>
                {me.profile?.displayName}
              </Text>
              <Text style={{ color: tokens.textSecondary, fontSize: 14 }}>
                @{me.profile?.handle} · {me.emailVerifiedAt ? 'Verified' : 'Unverified'}
              </Text>
              <View style={styles.statsRow}>
                <Text style={{ color: tokens.textSecondary }}>{me.profile?.postsCount ?? 0} posts</Text>
                <Text style={{ color: tokens.textSecondary }}>{me.profile?.followersCount ?? 0} followers</Text>
                <Text style={{ color: tokens.textSecondary }}>{me.profile?.followingCount ?? 0} following</Text>
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
              <View style={styles.rowBetween}>
                <Text style={{ color: tokens.textPrimary, fontSize: 15 }}>Private Account</Text>
                <Switch
                  value={me.privacySettings?.isPrivate ?? false}
                  onValueChange={(v) => void togglePrivate(v)}
                />
              </View>
              <Text style={{ color: tokens.textSecondary, fontSize: 13, marginTop: 12, marginBottom: 6 }}>
                Language
              </Text>
              <View style={styles.chipRow}>
                {(['en', 'hi', 'ne'] as SupportedLocale[]).map((code) => (
                  <Pressable
                    key={code}
                    onPress={() => void changeLocale(code)}
                    style={[
                      styles.chip,
                      {
                        borderColor: tokens.divider,
                        backgroundColor: locale === code ? tokens.selectedSurface : tokens.surface,
                      },
                    ]}
                  >
                    <Text style={{ color: locale === code ? tokens.primary : tokens.textSecondary, fontWeight: '600' }}>
                      {code.toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={{ color: tokens.textSecondary, fontSize: 13, marginTop: 12, marginBottom: 6 }}>
                Theme
              </Text>
              <View style={styles.chipRow}>
                {(['light', 'dark', 'system'] as const).map((mode) => (
                  <Pressable
                    key={mode}
                    onPress={() => setThemeMode(mode)}
                    style={[
                      styles.chip,
                      {
                        borderColor: tokens.divider,
                        backgroundColor: themeMode === mode ? tokens.selectedSurface : tokens.surface,
                      },
                    ]}
                  >
                    <Text style={{ color: themeMode === mode ? tokens.primary : tokens.textSecondary, fontWeight: '600' }}>
                      {mode.toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <Pressable
              onPress={() => void logout()}
              style={[styles.secondaryBtn, { borderColor: '#DC2626' }]}
            >
              <Text style={{ color: '#DC2626', fontWeight: '600' }}>Sign Out</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 16, gap: 16 },
  card: { padding: 16, borderRadius: 8, borderWidth: 1, gap: 8 },
  heading: { fontSize: 20, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 16, marginTop: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, justifyContent: 'center' },
  primaryBtn: { minHeight: 46, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  secondaryBtn: { minHeight: 46, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
