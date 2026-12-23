import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DARK_THEME, LIGHT_THEME } from '../../src/config/theme';
import { MOBILE_STRINGS, type SupportedLocale } from '../../src/localization';
import { apiFetch } from '../../src/services/apiClient';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

interface FeedPost {
  id: string;
  authorHandle: string;
  authorDisplayName: string;
  body: string;
  likesCount: number;
  commentsCount: number;
  repostsCount: number;
  likedByMe: boolean;
  createdAt: string;
}

export default function HomeScreen() {
  const systemScheme = useColorScheme();
  const { themeMode, locale, setLocale } = usePreferencesStore();
  const t = MOBILE_STRINGS[locale];
  const tokens =
    themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark')
      ? DARK_THEME
      : LIGHT_THEME;

  const [signedInHandle, setSignedInHandle] = useState<string | null>(null);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadFeed = useCallback(async (cursor?: string) => {
    const qs = cursor ? `?mode=home&limit=15&cursor=${encodeURIComponent(cursor)}` : '?mode=home&limit=15';
    const res = await apiFetch<{ data: FeedPost[]; pagination: { nextCursor: string | null } }>(
      `/feed${qs}`,
    );
    setPosts((prev) => (cursor ? [...prev, ...res.data] : res.data));
    setNextCursor(res.pagination.nextCursor);
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      const me = await apiFetch<{ data: { handle: string; preferredLanguage: SupportedLocale } }>('/auth/me');
      setSignedInHandle(me.data.handle);
      setLocale(me.data.preferredLanguage);
      await loadFeed();
    } catch {
      setSignedInHandle(null);
      setPosts([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadFeed, setLocale]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const toggleLike = async (post: FeedPost) => {
    await apiFetch(`/posts/${post.id}/like`, { method: post.likedByMe ? 'DELETE' : 'POST' });
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? { ...p, likedByMe: !p.likedByMe, likesCount: Math.max(0, p.likesCount + (p.likedByMe ? -1 : 1)) }
          : p,
      ),
    );
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]} edges={['top']}>
      <View
        style={[
          styles.header,
          { backgroundColor: tokens.surface, borderBottomColor: tokens.divider },
        ]}
      >
        <Text style={[styles.brand, { color: tokens.textPrimary }]}>{t.brand}</Text>
        <Pressable
          accessibilityLabel="Account"
          style={styles.iconBtn}
          onPress={() => router.push(signedInHandle ? '/(tabs)/profile' : '/(auth)/login')}
        >
          <Ionicons name="person-circle-outline" size={24} color={tokens.textPrimary} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.primary} />
        </View>
      ) : !signedInHandle ? (
        <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider, margin: 16 }]}>
          <Text style={{ color: tokens.textPrimary, fontSize: 18, fontWeight: '700' }}>Welcome to Zoomle Fly</Text>
          <Text style={{ color: tokens.textSecondary, fontSize: 14 }}>
            Sign in to view the live feed, create posts, threads, and connect with others.
          </Text>
          <Pressable
            onPress={() => router.push('/(auth)/login')}
            style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '600' }}>Sign In / Register</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void bootstrap();
              }}
            />
          }
          onEndReached={() => {
            if (nextCursor) void loadFeed(nextCursor);
          }}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={
            <View style={{ padding: 24, alignItems: 'center' }}>
              <Text style={{ color: tokens.textSecondary }}>No posts yet. Create one in the Create tab!</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View
              style={[
                styles.postCard,
                { backgroundColor: tokens.surface, borderBottomColor: tokens.divider },
              ]}
            >
              <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 14 }}>
                {item.authorDisplayName}{' '}
                <Text style={{ color: tokens.textSecondary, fontWeight: '400' }}>@{item.authorHandle}</Text>
              </Text>
              <Text style={{ color: tokens.textPrimary, fontSize: 15, lineHeight: 22, marginTop: 6 }}>
                {item.body}
              </Text>
              <View style={styles.actions}>
                <Pressable onPress={() => void toggleLike(item)} style={styles.actionBtn}>
                  <Ionicons
                    name={item.likedByMe ? 'heart' : 'heart-outline'}
                    size={20}
                    color={item.likedByMe ? tokens.primary : tokens.textSecondary}
                  />
                  <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{item.likesCount}</Text>
                </Pressable>
                <View style={styles.actionBtn}>
                  <Ionicons name="chatbubble-outline" size={18} color={tokens.textSecondary} />
                  <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{item.commentsCount}</Text>
                </View>
                <View style={styles.actionBtn}>
                  <Ionicons name="repeat-outline" size={20} color={tokens.textSecondary} />
                  <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>{item.repostsCount}</Text>
                </View>
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    minHeight: 56,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { fontSize: 20, fontWeight: '700' },
  iconBtn: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  card: { padding: 20, borderRadius: 8, borderWidth: 1, gap: 12 },
  primaryBtn: { minHeight: 46, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  postCard: { padding: 16, borderBottomWidth: 1 },
  actions: { flexDirection: 'row', gap: 20, marginTop: 12 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
});
