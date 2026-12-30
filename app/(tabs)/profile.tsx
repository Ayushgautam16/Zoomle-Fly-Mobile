import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../../src/hooks/useThemeTokens';
import { MOBILE_STRINGS, type SupportedLocale } from '../../src/localization';
import { clearAuthTokens } from '../../src/security/secureStorage';
import { apiFetch, MobileApiError } from '../../src/services/apiClient';
import { useAuthStore } from '../../src/store/useAuthStore';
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
  privacySettings: { isPrivate: boolean; showOnlineStatus: boolean } | null;
}

export default function ProfileTab() {
  const { tokens } = useThemeTokens();
  const { themeMode, locale, setThemeMode, setLocale } = usePreferencesStore();
  const setUser = useAuthStore((s) => s.setUser);
  const t = MOBILE_STRINGS[locale];

  const [me, setMe] = useState<UserMe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');

  useEffect(() => {
    void apiFetch<{ data: UserMe }>('/users/me')
      .then((res) => {
        setMe(res.data);
        setLocale(res.data.preferredLanguage);
        setUser({
          id: res.data.id,
          handle: res.data.profile?.handle ?? 'user',
          displayName: res.data.profile?.displayName ?? 'Zoomle Member',
          preferredLanguage: res.data.preferredLanguage,
        });
      })
      .catch((err) => {
        if (err instanceof MobileApiError && err.status === 401) {
          setMe(null);
          setUser(null);
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load profile');
        }
      })
      .finally(() => setLoading(false));
  }, [setLocale, setUser]);

  const togglePrivate = async (isPrivate: boolean) => {
    if (!me) return;
    try {
      await apiFetch('/users/me/privacy', { method: 'PATCH', body: JSON.stringify({ isPrivate }) });
      setMe({ ...me, privacySettings: { isPrivate, showOnlineStatus: me.privacySettings?.showOnlineStatus ?? true } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update privacy');
    }
  };

  const changeLocale = async (next: SupportedLocale) => {
    setLocale(next);
    if (me) {
      await apiFetch('/users/me/preferences', { method: 'PATCH', body: JSON.stringify({ preferredLanguage: next }) }).catch(() => undefined);
    }
  };

  const saveEdit = async () => {
    if (!me || !editName.trim()) return;
    try {
      await apiFetch('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ displayName: editName.trim(), bio: editBio.trim() || null }),
      });
      setMe({
        ...me,
        profile: me.profile ? { ...me.profile, displayName: editName.trim(), bio: editBio.trim() || null } : me.profile,
      });
      setEditing(false);
    } catch (err) {
      Alert.alert('Save failed', err instanceof Error ? err.message : 'Could not update profile');
    }
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      await clearAuthTokens();
      setMe(null);
      setUser(null);
    }
  };

  const shortcuts = [
    { label: t.ecosystem.messages, icon: 'chatbubble-ellipses-outline' as const, route: '/messages' as const },
    { label: t.ecosystem.videos, icon: 'videocam-outline' as const, route: '/videos' as const },
    { label: t.ecosystem.courses, icon: 'school-outline' as const, route: '/courses' as const },
    { label: t.ecosystem.events, icon: 'calendar-outline' as const, route: '/events' as const },
    { label: t.ecosystem.challenges, icon: 'trophy-outline' as const, route: '/challenges' as const },
    { label: t.ecosystem.subscriptions, icon: 'sparkles-outline' as const, route: '/subscriptions' as const },
    { label: t.ecosystem.notifications, icon: 'notifications-outline' as const, route: '/notifications' as const },
  ];

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <ScrollView contentContainerStyle={styles.container}>
        {loading && <ActivityIndicator color={tokens.primary} />}
        {error && <Text style={{ color: tokens.danger, fontSize: 13 }}>{error}</Text>}

        {!loading && !me && (
          <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
            <Text style={[styles.heading, { color: tokens.textPrimary }]}>You are signed out</Text>
            <Pressable onPress={() => router.push('/(auth)/login')} style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}>
              <Text style={styles.primaryBtnText}>{t.auth.signIn}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/(auth)/register')} style={[styles.secondaryBtn, { borderColor: tokens.divider }]}>
              <Text style={{ color: tokens.textPrimary, fontWeight: '600' }}>{t.auth.signUp}</Text>
            </Pressable>
          </View>
        )}

        {me && (
          <>
            <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.heading, { color: tokens.textPrimary }]}>{me.profile?.displayName}</Text>
                  <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>
                    @{me.profile?.handle} · {me.emailVerifiedAt ? 'Verified' : 'Unverified'}
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    setEditName(me.profile?.displayName ?? '');
                    setEditBio(me.profile?.bio ?? '');
                    setEditing(true);
                  }}
                  style={[styles.chip, { borderColor: tokens.divider, backgroundColor: tokens.canvas }]}
                >
                  <Text style={{ color: tokens.primary, fontWeight: '600', fontSize: 12 }}>Edit</Text>
                </Pressable>
              </View>
              {me.profile?.bio && <Text style={{ color: tokens.textPrimary, fontSize: 14 }}>{me.profile.bio}</Text>}
              <View style={styles.statsRow}>
                <Text style={{ color: tokens.textSecondary, fontWeight: '600' }}>{me.profile?.postsCount ?? 0} posts</Text>
                <Text style={{ color: tokens.textSecondary, fontWeight: '600' }}>{me.profile?.followersCount ?? 0} followers</Text>
                <Text style={{ color: tokens.textSecondary, fontWeight: '600' }}>{me.profile?.followingCount ?? 0} following</Text>
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
              <Text style={{ color: tokens.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 4 }}>
                ALL ZOOMLE FLY TOOLS
              </Text>
              {shortcuts.map((s) => (
                <Pressable key={s.route} onPress={() => router.push(s.route)} style={styles.menuRow}>
                  <Ionicons name={s.icon} size={20} color={tokens.primary} />
                  <Text style={{ color: tokens.textPrimary, fontSize: 15, flex: 1 }}>{s.label}</Text>
                  <Ionicons name="chevron-forward" size={18} color={tokens.textSecondary} />
                </Pressable>
              ))}
            </View>

            <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
              <View style={styles.rowBetween}>
                <Text style={{ color: tokens.textPrimary, fontSize: 15 }}>Private Account</Text>
                <Switch value={me.privacySettings?.isPrivate ?? false} onValueChange={(v) => void togglePrivate(v)} />
              </View>
              <Text style={{ color: tokens.textSecondary, fontSize: 13, marginTop: 8 }}>{t.languageLabel}</Text>
              <View style={styles.chipRow}>
                {(['en', 'hi', 'ne'] as SupportedLocale[]).map((code) => (
                  <Pressable
                    key={code}
                    onPress={() => void changeLocale(code)}
                    style={[styles.chip, { borderColor: tokens.divider, backgroundColor: locale === code ? tokens.selectedSurface : tokens.canvas }]}
                  >
                    <Text style={{ color: locale === code ? tokens.primary : tokens.textSecondary, fontWeight: '600' }}>{code.toUpperCase()}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={{ color: tokens.textSecondary, fontSize: 13, marginTop: 8 }}>{t.themeLabel}</Text>
              <View style={styles.chipRow}>
                {(['light', 'dark', 'system'] as const).map((mode) => (
                  <Pressable
                    key={mode}
                    onPress={() => setThemeMode(mode)}
                    style={[styles.chip, { borderColor: tokens.divider, backgroundColor: themeMode === mode ? tokens.selectedSurface : tokens.canvas }]}
                  >
                    <Text style={{ color: themeMode === mode ? tokens.primary : tokens.textSecondary, fontWeight: '600' }}>{mode.toUpperCase()}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <Pressable onPress={() => void logout()} style={[styles.secondaryBtn, { borderColor: tokens.danger }]}>
              <Text style={{ color: tokens.danger, fontWeight: '600' }}>{t.auth.signOut}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>

      <Modal visible={editing} transparent animationType="fade" onRequestClose={() => setEditing(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
            <Text style={{ color: tokens.textPrimary, fontSize: 17, fontWeight: '700' }}>Edit Profile</Text>
            <TextInput
              value={editName}
              onChangeText={setEditName}
              placeholder="Display name"
              placeholderTextColor={tokens.textSecondary}
              style={[styles.input, { backgroundColor: tokens.canvas, color: tokens.textPrimary, borderColor: tokens.divider }]}
            />
            <TextInput
              value={editBio}
              onChangeText={setEditBio}
              placeholder="Bio"
              placeholderTextColor={tokens.textSecondary}
              multiline
              style={[styles.input, { minHeight: 80, backgroundColor: tokens.canvas, color: tokens.textPrimary, borderColor: tokens.divider }]}
            />
            <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
              <Pressable onPress={() => setEditing(false)} style={[styles.chip, { borderColor: tokens.divider }]}>
                <Text style={{ color: tokens.textPrimary }}>Cancel</Text>
              </Pressable>
              <Pressable onPress={() => void saveEdit()} style={[styles.chip, { backgroundColor: tokens.primary, borderColor: tokens.primary }]}>
                <Text style={{ color: '#FFFFFF', fontWeight: '600' }}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 16, gap: 14, paddingBottom: 96 },
  card: { padding: 16, borderRadius: 10, borderWidth: 1, gap: 8 },
  heading: { fontSize: 20, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 16, marginTop: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: { minHeight: 38, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, justifyContent: 'center' },
  primaryBtn: { minHeight: 46, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  secondaryBtn: { minHeight: 46, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  sheet: { padding: 20, borderRadius: 12, borderWidth: 1, gap: 12 },
  input: { minHeight: 44, borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, fontSize: 14 },
});
