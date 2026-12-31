import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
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
import { clearAuthTokens, saveAuthTokens } from '../../src/security/secureStorage';
import { apiFetch, MobileApiError, resolveMediaUrl } from '../../src/services/apiClient';
import { useAuthStore } from '../../src/store/useAuthStore';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

const GRID_TILE = Math.floor((Dimensions.get('window').width - 4) / 3);

interface UserMe {
  id: string;
  email: string | null;
  emailVerifiedAt: string | null;
  preferredLanguage: SupportedLocale;
  profile: {
    handle: string;
    displayName: string;
    bio: string | null;
    avatarAssetId: string | null;
    followersCount: number;
    followingCount: number;
    postsCount: number;
  } | null;
  privacySettings: { isPrivate: boolean; showOnlineStatus: boolean } | null;
}

interface MyPostTile {
  id: string;
  body: string;
  likesCount: number;
  media: Array<{ id: string; url: string }>;
}

export default function ProfileTab() {
  const { tokens } = useThemeTokens();
  const { themeMode, locale, setThemeMode, setLocale } = usePreferencesStore();
  const setUser = useAuthStore((s) => s.setUser);
  const t = MOBILE_STRINGS[locale];

  const [me, setMe] = useState<UserMe | null>(null);
  const [tiles, setTiles] = useState<MyPostTile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [demoPersonas, setDemoPersonas] = useState<Array<{ key: string; label: string; roleTag: string }>>([]);
  const [switchingPersona, setSwitchingPersona] = useState<string | null>(null);

  const loadProfile = async () => {
    setLoading(true);
    try {
      const [res, myPosts] = await Promise.all([
        apiFetch<{ data: UserMe }>('/users/me'),
        apiFetch<{ data: MyPostTile[] }>('/posts/mine').catch(() => ({ data: [] as MyPostTile[] })),
      ]);
      setMe(res.data);
      setTiles(myPosts.data);
      setLocale(res.data.preferredLanguage);
      setUser({
        id: res.data.id,
        handle: res.data.profile?.handle ?? 'user',
        displayName: res.data.profile?.displayName ?? 'Zoomlefly Member',
        avatarUrl: res.data.profile?.avatarAssetId
          ? `/api/v1/media/${res.data.profile.avatarAssetId}`
          : null,
        preferredLanguage: res.data.preferredLanguage,
      });
    } catch (err) {
      if (err instanceof MobileApiError && err.status === 401) {
        setMe(null);
        setUser(null);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load profile');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProfile();
    if (__DEV__ || process.env.EXPO_PUBLIC_DEMO_AUTO_LOGIN === 'true') {
      void apiFetch<{ data: Array<{ key: string; label: string; roleTag: string }> }>('/auth/demo-personas')
        .then((r) => setDemoPersonas(r.data))
        .catch(() => setDemoPersonas([]));
    }
  }, []);

  const switchDemoProfile = async (personaKey: string) => {
    setSwitchingPersona(personaKey);
    try {
      const res = await apiFetch<{
        data: {
          accessToken: string;
          refreshToken: string;
          user: { id: string; handle: string; displayName: string; avatarUrl?: string | null; preferredLanguage: SupportedLocale };
        };
      }>('/auth/demo-session', {
        method: 'POST',
        body: JSON.stringify({ personaKey }),
      });
      await saveAuthTokens(res.data.accessToken, res.data.refreshToken);
      setUser(res.data.user);
      setLocale(res.data.user.preferredLanguage);
      setShowSettings(false);
      await loadProfile();
      Alert.alert('Demo Switched', `Now viewing as @${res.data.user.handle}.`);
    } catch (err) {
      Alert.alert('Switch failed', err instanceof Error ? err.message : 'Unable to switch persona');
    } finally {
      setSwitchingPersona(null);
    }
  };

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
      setShowSettings(false);
    }
  };

  const avatarUri = me?.profile?.avatarAssetId
    ? resolveMediaUrl(`/api/v1/media/${me.profile.avatarAssetId}`)
    : null;

  const shortcuts = [
    { label: t.ecosystem.messages, icon: 'paper-plane-outline' as const, route: '/messages' as const },
    { label: t.ecosystem.videos, icon: 'videocam-outline' as const, route: '/videos' as const },
    { label: t.ecosystem.courses, icon: 'school-outline' as const, route: '/courses' as const },
    { label: t.ecosystem.events, icon: 'calendar-outline' as const, route: '/events' as const },
    { label: t.ecosystem.challenges, icon: 'trophy-outline' as const, route: '/challenges' as const },
    { label: t.ecosystem.subscriptions, icon: 'star-outline' as const, route: '/subscriptions' as const },
    { label: t.ecosystem.notifications, icon: 'heart-outline' as const, route: '/notifications' as const },
  ];

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]} edges={['top']}>
      {/* Instagram-style top username header */}
      <View style={[styles.topBar, { borderBottomColor: tokens.divider }]}>
        <Text style={{ color: tokens.textPrimary, fontSize: 18, fontWeight: '800', letterSpacing: -0.4 }}>
          @{me?.profile?.handle ?? 'profile'}
        </Text>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <Pressable onPress={() => router.push('/(tabs)/create')} style={styles.iconBtn}>
            <Ionicons name="add-circle-outline" size={24} color={tokens.textPrimary} />
          </Pressable>
          <Pressable onPress={() => setShowSettings(true)} style={styles.iconBtn}>
            <Ionicons name="menu-outline" size={26} color={tokens.textPrimary} />
          </Pressable>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 70 }}>
        {loading && <ActivityIndicator color={tokens.textPrimary} style={{ marginTop: 24 }} />}
        {error && <Text style={{ color: tokens.danger, fontSize: 13, padding: 12 }}>{error}</Text>}

        {!loading && !me && (
          <View style={[styles.signedOutCard, { borderColor: tokens.divider }]}>
            <Text style={{ color: tokens.textPrimary, fontSize: 18, fontWeight: '700' }}>Signed out</Text>
            <Pressable onPress={() => router.push('/(auth)/login')} style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}>
              <Text style={{ color: tokens.onPrimary, fontWeight: '700' }}>{t.auth.signIn}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/(auth)/register')} style={[styles.actionBtn, { borderColor: tokens.divider, width: '100%' }]}>
              <Text style={{ color: tokens.textPrimary, fontWeight: '600' }}>{t.auth.signUp}</Text>
            </Pressable>
          </View>
        )}

        {me && (
          <>
            {/* Instagram Profile Header: Avatar Left + 3 Bold Counters Right */}
            <View style={styles.profileTop}>
              <View style={[styles.avatarRing, { borderColor: tokens.textPrimary }]}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatarLg} contentFit="cover" />
                ) : (
                  <View style={[styles.avatarLg, { backgroundColor: tokens.elevated, alignItems: 'center', justifyContent: 'center' }]}>
                    <Ionicons name="person" size={34} color={tokens.textSecondary} />
                  </View>
                )}
              </View>
              <View style={styles.counters}>
                <View style={styles.counterCol}>
                  <Text style={[styles.counterNum, { color: tokens.textPrimary }]}>{me.profile?.postsCount ?? 0}</Text>
                  <Text style={[styles.counterLbl, { color: tokens.textSecondary }]}>posts</Text>
                </View>
                <Pressable onPress={() => router.push('/followers')} style={styles.counterCol}>
                  <Text style={[styles.counterNum, { color: tokens.textPrimary }]}>{me.profile?.followersCount ?? 0}</Text>
                  <Text style={[styles.counterLbl, { color: tokens.textSecondary }]}>followers</Text>
                </Pressable>
                <Pressable onPress={() => router.push('/followers')} style={styles.counterCol}>
                  <Text style={[styles.counterNum, { color: tokens.textPrimary }]}>{me.profile?.followingCount ?? 0}</Text>
                  <Text style={[styles.counterLbl, { color: tokens.textSecondary }]}>following</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.bioBlock}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: '700' }}>
                  {me.profile?.displayName}
                </Text>
                {me.emailVerifiedAt && <Ionicons name="checkmark-circle" size={14} color={tokens.textPrimary} />}
              </View>
              {me.profile?.bio && (
                <Text style={{ color: tokens.textPrimary, fontSize: 13, lineHeight: 18 }}>{me.profile.bio}</Text>
              )}
            </View>

            {/* Tight monochrome button row */}
            <View style={styles.btnRow}>
              <Pressable
                onPress={() => {
                  setEditName(me.profile?.displayName ?? '');
                  setEditBio(me.profile?.bio ?? '');
                  setEditing(true);
                }}
                style={[styles.actionBtn, { backgroundColor: tokens.elevated, borderColor: tokens.divider, flex: 1 }]}
              >
                <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 13 }}>Edit profile</Text>
              </Pressable>
              <Pressable
                onPress={() => setShowSettings(true)}
                style={[styles.actionBtn, { backgroundColor: tokens.elevated, borderColor: tokens.divider, flex: 1 }]}
              >
                <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 13 }}>Menu & Theme</Text>
              </Pressable>
            </View>

            {/* Compact horizontal tools strip */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.toolStrip}>
              {shortcuts.map((s) => (
                <Pressable key={s.route} onPress={() => router.push(s.route)} style={styles.toolItem}>
                  <View style={[styles.toolCircle, { backgroundColor: tokens.elevated, borderColor: tokens.divider }]}>
                    <Ionicons name={s.icon} size={20} color={tokens.textPrimary} />
                  </View>
                  <Text numberOfLines={1} style={{ color: tokens.textPrimary, fontSize: 11 }}>{s.label}</Text>
                </Pressable>
              ))}
            </ScrollView>

            {/* Instagram 3-column photo grid header */}
            <View style={[styles.gridHeader, { borderTopColor: tokens.divider, borderBottomColor: tokens.divider }]}>
              <View style={[styles.gridTab, { borderBottomColor: tokens.textPrimary }]}>
                <Ionicons name="grid-outline" size={20} color={tokens.textPrimary} />
              </View>
            </View>

            {/* Tight 3-column photo grid */}
            <View style={styles.grid}>
              {tiles.map((post) => {
                const img = post.media?.[0] ? resolveMediaUrl(post.media[0].url) : null;
                return (
                  <Pressable
                    key={post.id}
                    onPress={() => router.push(`/post/${post.id}`)}
                    style={[styles.tile, { backgroundColor: tokens.elevated }]}
                  >
                    {img ? (
                      <Image source={{ uri: img }} style={StyleSheet.absoluteFill} contentFit="cover" />
                    ) : (
                      <View style={styles.tileTextWrap}>
                        <Text numberOfLines={3} style={{ color: tokens.textPrimary, fontSize: 10 }}>
                          {post.body}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

      {/* Settings & Theme Drawer */}
      <Modal visible={showSettings} animationType="slide" onRequestClose={() => setShowSettings(false)}>
        <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
          <View style={[styles.topBar, { borderBottomColor: tokens.divider }]}>
            <Text style={{ color: tokens.textPrimary, fontSize: 17, fontWeight: '700' }}>Settings & Appearance</Text>
            <Pressable onPress={() => setShowSettings(false)} style={styles.iconBtn}>
              <Ionicons name="close" size={24} color={tokens.textPrimary} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 14, gap: 14 }}>
            <View style={[styles.settingCard, { backgroundColor: tokens.elevated, borderColor: tokens.divider }]}>
              <View style={styles.rowBetween}>
                <Text style={{ color: tokens.textPrimary, fontSize: 15, fontWeight: '600' }}>Private Account</Text>
                <Switch value={me?.privacySettings?.isPrivate ?? false} onValueChange={(v) => void togglePrivate(v)} />
              </View>
              <Text style={{ color: tokens.textSecondary, fontSize: 12, marginTop: 10 }}>{t.languageLabel}</Text>
              <View style={styles.chipRow}>
                {(['en', 'hi', 'ne'] as SupportedLocale[]).map((code) => (
                  <Pressable
                    key={code}
                    onPress={() => void changeLocale(code)}
                    style={[
                      styles.chip,
                      {
                        borderColor: locale === code ? tokens.primary : tokens.divider,
                        backgroundColor: locale === code ? tokens.primary : tokens.surface,
                      },
                    ]}
                  >
                    <Text style={{ color: locale === code ? tokens.onPrimary : tokens.textPrimary, fontWeight: '700', fontSize: 12 }}>
                      {code.toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={{ color: tokens.textSecondary, fontSize: 12, marginTop: 10 }}>{t.themeLabel}</Text>
              <View style={styles.chipRow}>
                {(['light', 'dark', 'system'] as const).map((mode) => (
                  <Pressable
                    key={mode}
                    onPress={() => setThemeMode(mode)}
                    style={[
                      styles.chip,
                      {
                        borderColor: themeMode === mode ? tokens.primary : tokens.divider,
                        backgroundColor: themeMode === mode ? tokens.primary : tokens.surface,
                      },
                    ]}
                  >
                    <Text style={{ color: themeMode === mode ? tokens.onPrimary : tokens.textPrimary, fontWeight: '700', fontSize: 12 }}>
                      {mode.toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            {demoPersonas.length > 0 && (
              <View style={[styles.settingCard, { backgroundColor: tokens.elevated, borderColor: tokens.divider }]}>
                <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: '700' }}>
                  Switch Demo Profile (UAT Only)
                </Text>
                <Text style={{ color: tokens.textSecondary, fontSize: 11, marginBottom: 4 }}>
                  Customer personas only — admin &amp; advertiser access requires separate sign-in.
                </Text>
                {demoPersonas.map((p) => (
                  <Pressable
                    key={p.key}
                    disabled={switchingPersona !== null}
                    onPress={() => void switchDemoProfile(p.key)}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingVertical: 8,
                      borderTopWidth: 0.5,
                      borderTopColor: tokens.divider,
                    }}
                  >
                    <View>
                      <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 13 }}>{p.label}</Text>
                      <Text style={{ color: tokens.textSecondary, fontSize: 11 }}>{p.roleTag}</Text>
                    </View>
                    <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 11 }}>
                      {switchingPersona === p.key ? '…' : 'Switch'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            <Pressable
              onPress={() => {
                setShowSettings(false);
                router.push('/settings');
              }}
              style={[styles.actionBtn, { borderColor: tokens.divider, backgroundColor: tokens.elevated, height: 46 }]}
            >
              <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 14 }}>
                Privacy, Safety &amp; Account Deletion
              </Text>
            </Pressable>

            <Pressable onPress={() => void logout()} style={[styles.actionBtn, { borderColor: tokens.danger, height: 46 }]}>
              <Text style={{ color: tokens.danger, fontWeight: '700' }}>{t.auth.signOut}</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Edit Profile Modal */}
      <Modal visible={editing} transparent animationType="fade" onRequestClose={() => setEditing(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
            <Text style={{ color: tokens.textPrimary, fontSize: 17, fontWeight: '700' }}>Edit Profile</Text>
            <TextInput
              value={editName}
              onChangeText={setEditName}
              placeholder="Display name"
              placeholderTextColor={tokens.textSecondary}
              style={[styles.input, { backgroundColor: tokens.elevated, color: tokens.textPrimary, borderColor: tokens.divider }]}
            />
            <TextInput
              value={editBio}
              onChangeText={setEditBio}
              placeholder="Bio"
              placeholderTextColor={tokens.textSecondary}
              multiline
              style={[styles.input, { minHeight: 72, backgroundColor: tokens.elevated, color: tokens.textPrimary, borderColor: tokens.divider }]}
            />
            <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end' }}>
              <Pressable onPress={() => setEditing(false)} style={[styles.chip, { borderColor: tokens.divider }]}>
                <Text style={{ color: tokens.textPrimary }}>Cancel</Text>
              </Pressable>
              <Pressable onPress={() => void saveEdit()} style={[styles.chip, { backgroundColor: tokens.primary, borderColor: tokens.primary }]}>
                <Text style={{ color: tokens.onPrimary, fontWeight: '700' }}>Save</Text>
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
  topBar: { height: 48, paddingHorizontal: 14, borderBottomWidth: 0.75, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  profileTop: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: 12, gap: 20 },
  avatarRing: { width: 84, height: 84, borderRadius: 42, borderWidth: 2, padding: 2, overflow: 'hidden' },
  avatarLg: { width: '100%', height: '100%', borderRadius: 40 },
  counters: { flex: 1, flexDirection: 'row', justifyContent: 'space-around' },
  counterCol: { alignItems: 'center' },
  counterNum: { fontSize: 17, fontWeight: '800' },
  counterLbl: { fontSize: 12 },
  bioBlock: { paddingHorizontal: 14, paddingTop: 8, gap: 2 },
  btnRow: { flexDirection: 'row', gap: 6, paddingHorizontal: 14, paddingTop: 10 },
  actionBtn: { height: 34, borderRadius: 8, borderWidth: 0.75, alignItems: 'center', justifyContent: 'center' },
  primaryBtn: { width: '100%', height: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  toolStrip: { paddingHorizontal: 14, paddingVertical: 12, gap: 14 },
  toolItem: { alignItems: 'center', width: 58, gap: 4 },
  toolCircle: { width: 52, height: 52, borderRadius: 26, borderWidth: 0.75, alignItems: 'center', justifyContent: 'center' },
  gridHeader: { borderTopWidth: 0.75, borderBottomWidth: 0.75, flexDirection: 'row' },
  gridTab: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 1.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, paddingTop: 2 },
  tile: { width: GRID_TILE, height: GRID_TILE, overflow: 'hidden' },
  tileTextWrap: { flex: 1, padding: 6, justifyContent: 'center' },
  signedOutCard: { margin: 20, padding: 24, borderRadius: 14, borderWidth: 1, alignItems: 'center', gap: 12 },
  settingCard: { padding: 14, borderRadius: 12, borderWidth: 0.75, gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chipRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  chip: { minHeight: 36, paddingHorizontal: 14, borderRadius: 8, borderWidth: 0.75, justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 },
  sheet: { padding: 18, borderRadius: 14, borderWidth: 1, gap: 10 },
  input: { minHeight: 42, borderRadius: 8, borderWidth: 0.75, paddingHorizontal: 12, paddingVertical: 8, fontSize: 14 },
});
