import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ZoomleLogo } from '../../src/components/ZoomleLogo';
import { useThemeTokens } from '../../src/hooks/useThemeTokens';
import { MOBILE_STRINGS, type SupportedLocale } from '../../src/localization';
import { apiFetch, resolveMediaUrl } from '../../src/services/apiClient';
import { useAuthStore } from '../../src/store/useAuthStore';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

interface StoryRow {
  id: string;
  authorHandle: string | null;
  authorDisplayName: string | null;
  caption: string | null;
  mediaUrl: string | null;
  viewsCount: number;
}

interface FeedPost {
  id: string;
  authorId: string;
  authorHandle: string;
  authorDisplayName: string;
  body: string;
  likesCount: number;
  commentsCount: number;
  repostsCount: number;
  sharesCount: number;
  likedByMe: boolean;
  createdAt: string;
  media: Array<{ id: string; mediaKind: string; mimeType: string; url: string }>;
}

interface CommentRow {
  id: string;
  body: string;
  authorHandle?: string;
  author?: { profile?: { handle?: string; displayName?: string } };
  createdAt: string;
}

export default function HomeScreen() {
  const { tokens } = useThemeTokens();
  const locale = usePreferencesStore((s) => s.locale);
  const setLocale = usePreferencesStore((s) => s.setLocale);
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const t = MOBILE_STRINGS[locale];

  const [stories, setStories] = useState<StoryRow[]>([]);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modals: Story Viewer & Comments Sheet
  const [activeStory, setActiveStory] = useState<StoryRow | null>(null);
  const [commentPost, setCommentPost] = useState<FeedPost | null>(null);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [commentDraft, setCommentDraft] = useState('');

  const loadFeed = useCallback(async (cursor?: string) => {
    const qs = cursor
      ? `?mode=home&limit=15&cursor=${encodeURIComponent(cursor)}`
      : '?mode=home&limit=15';
    const res = await apiFetch<{ data: FeedPost[]; pagination: { nextCursor: string | null } }>(
      `/feed${qs}`,
    );
    setPosts((prev) => (cursor ? [...prev, ...res.data] : res.data));
    setNextCursor(res.pagination.nextCursor);
  }, []);

  const bootstrap = useCallback(async () => {
    setError(null);
    try {
      const me = await apiFetch<{
        data: { id: string; handle: string; displayName: string; preferredLanguage: SupportedLocale };
      }>('/auth/me');
      setUser(me.data);
      setLocale(me.data.preferredLanguage);
      await Promise.all([
        loadFeed(),
        apiFetch<{ data: StoryRow[] }>('/stories')
          .then((r) => setStories(r.data))
          .catch(() => setStories([])),
      ]);
    } catch {
      setUser(null);
      setPosts([]);
      setStories([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadFeed, setLocale, setUser]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const toggleLike = async (post: FeedPost) => {
    try {
      await apiFetch(`/posts/${post.id}/like`, { method: post.likedByMe ? 'DELETE' : 'POST' });
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? {
                ...p,
                likedByMe: !p.likedByMe,
                likesCount: Math.max(0, p.likesCount + (p.likedByMe ? -1 : 1)),
              }
            : p,
        ),
      );
    } catch (err) {
      Alert.alert('Action failed', err instanceof Error ? err.message : 'Unable to update like');
    }
  };

  const repost = async (post: FeedPost) => {
    try {
      await apiFetch(`/posts/${post.id}/repost`, { method: 'POST' });
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, repostsCount: p.repostsCount + 1 } : p)),
      );
      Alert.alert('Reposted', 'Shared to your followers.');
    } catch (err) {
      Alert.alert('Repost failed', err instanceof Error ? err.message : 'Unable to repost');
    }
  };

  const sharePost = async (post: FeedPost) => {
    try {
      await apiFetch(`/posts/${post.id}/share`, { method: 'POST' });
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, sharesCount: p.sharesCount + 1 } : p)),
      );
      Alert.alert('Link recorded', `Share count updated for @${post.authorHandle}'s post.`);
    } catch {
      // Non-fatal
    }
  };

  const openComments = async (post: FeedPost) => {
    setCommentPost(post);
    setComments([]);
    try {
      const res = await apiFetch<{ data: CommentRow[] }>(`/posts/${post.id}/comments`);
      setComments(res.data);
    } catch {
      setComments([]);
    }
  };

  const submitComment = async () => {
    if (!commentPost || !commentDraft.trim()) return;
    try {
      const res = await apiFetch<{ data: CommentRow }>(`/posts/${commentPost.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body: commentDraft.trim() }),
      });
      setComments((prev) => [...prev, res.data]);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === commentPost.id ? { ...p, commentsCount: p.commentsCount + 1 } : p,
        ),
      );
      setCommentDraft('');
    } catch (err) {
      Alert.alert('Comment failed', err instanceof Error ? err.message : 'Could not post comment');
    }
  };

  const openStory = (s: StoryRow) => {
    setActiveStory(s);
    void apiFetch(`/stories/${s.id}/view`, { method: 'POST' }).catch(() => undefined);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]} edges={['top']}>
      {/* Stitch M01 Top Bar: Logo left, Search / Bell / Inbox right */}
      <View
        style={[
          styles.header,
          { backgroundColor: tokens.surface, borderBottomColor: tokens.divider },
        ]}
      >
        <ZoomleLogo size={24} />
        <View style={styles.headerIcons}>
          <Pressable
            accessibilityLabel="Search"
            style={styles.iconBtn}
            onPress={() => router.push('/search')}
          >
            <Ionicons name="search-outline" size={22} color={tokens.textPrimary} />
          </Pressable>
          <Pressable
            accessibilityLabel="Notifications"
            style={styles.iconBtn}
            onPress={() => router.push('/notifications')}
          >
            <Ionicons name="notifications-outline" size={22} color={tokens.textPrimary} />
          </Pressable>
          <Pressable
            accessibilityLabel="Messages"
            style={styles.iconBtn}
            onPress={() => router.push('/messages')}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={22} color={tokens.textPrimary} />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.primary} size="large" />
        </View>
      ) : !user ? (
        <View style={[styles.welcomeCard, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
          <ZoomleLogo size={36} showText={false} />
          <Text style={{ color: tokens.textPrimary, fontSize: 20, fontWeight: '700' }}>
            {t.auth.welcomeTitle}
          </Text>
          <Text style={{ color: tokens.textSecondary, fontSize: 14, lineHeight: 20, textAlign: 'center' }}>
            {t.auth.welcomeSub}
          </Text>
          <Pressable
            onPress={() => router.push('/(auth)/login')}
            style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 15 }}>{t.auth.signIn}</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/(auth)/register')}
            style={[styles.secondaryBtn, { borderColor: tokens.divider }]}
          >
            <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 14 }}>{t.auth.signUp}</Text>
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
          ListHeaderComponent={
            <View style={{ backgroundColor: tokens.surface, borderBottomWidth: 1, borderBottomColor: tokens.divider }}>
              {/* Stitch M01 Stories Row */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.storiesRow}
              >
                <Pressable
                  onPress={() => router.push('/(tabs)/create')}
                  style={styles.storyItem}
                >
                  <View style={[styles.storyRing, { borderColor: tokens.divider }]}>
                    <View style={[styles.storyAvatar, { backgroundColor: tokens.selectedSurface }]}>
                      <Ionicons name="person" size={24} color={tokens.primary} />
                    </View>
                    <View style={[styles.plusBadge, { backgroundColor: tokens.primary, borderColor: tokens.surface }]}>
                      <Ionicons name="add" size={12} color="#FFFFFF" />
                    </View>
                  </View>
                  <Text numberOfLines={1} style={[styles.storyLabel, { color: tokens.textSecondary }]}>
                    {t.yourStory}
                  </Text>
                </Pressable>

                {stories.slice(0, 12).map((s) => (
                  <Pressable key={s.id} onPress={() => openStory(s)} style={styles.storyItem}>
                    <View style={[styles.storyRing, { borderColor: tokens.primary }]}>
                      {resolveMediaUrl(s.mediaUrl) ? (
                        <Image
                          source={{ uri: resolveMediaUrl(s.mediaUrl)! }}
                          style={styles.storyAvatar}
                          contentFit="cover"
                        />
                      ) : (
                        <View style={[styles.storyAvatar, { backgroundColor: tokens.elevated }]}>
                          <Text style={{ color: tokens.textPrimary, fontWeight: '700' }}>
                            {(s.authorDisplayName ?? 'Z')[0]}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text numberOfLines={1} style={[styles.storyLabel, { color: tokens.textPrimary }]}>
                      {(s.authorDisplayName ?? 'Member').split(' ')[0]}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              {/* Quick Ecosystem Shortcut Chips */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.quickRow}
              >
                {[
                  { label: t.ecosystem.videos, icon: 'videocam-outline' as const, route: '/videos' as const },
                  { label: t.ecosystem.courses, icon: 'school-outline' as const, route: '/courses' as const },
                  { label: t.ecosystem.events, icon: 'calendar-outline' as const, route: '/events' as const },
                  { label: t.ecosystem.challenges, icon: 'trophy-outline' as const, route: '/challenges' as const },
                  { label: t.ecosystem.subscriptions, icon: 'sparkles-outline' as const, route: '/subscriptions' as const },
                ].map((q) => (
                  <Pressable
                    key={q.route}
                    onPress={() => router.push(q.route)}
                    style={[styles.quickChip, { backgroundColor: tokens.canvas, borderColor: tokens.divider }]}
                  >
                    <Ionicons name={q.icon} size={15} color={tokens.primary} />
                    <Text style={{ color: tokens.textPrimary, fontSize: 12, fontWeight: '600' }}>{q.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              {error && <Text style={{ color: tokens.danger, padding: 12 }}>{error}</Text>}
            </View>
          }
          ListEmptyComponent={
            <View style={{ padding: 32, alignItems: 'center' }}>
              <Text style={{ color: tokens.textSecondary }}>No posts yet. Create one in the Create tab!</Text>
            </View>
          }
          renderItem={({ item }) => {
            const imgUrl = item.media?.[0] ? resolveMediaUrl(item.media[0].url) : null;
            return (
              <View style={[styles.postCard, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
                <View style={styles.postHeader}>
                  <View style={[styles.avatarSm, { backgroundColor: tokens.selectedSurface }]}>
                    <Text style={{ color: tokens.primary, fontWeight: '700' }}>
                      {(item.authorDisplayName || item.authorHandle)[0]?.toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 14 }}>
                      {item.authorDisplayName}
                    </Text>
                    <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>
                      @{item.authorHandle} · {new Date(item.createdAt).toLocaleDateString()}
                    </Text>
                  </View>
                  <Ionicons name="ellipsis-horizontal" size={18} color={tokens.textSecondary} />
                </View>

                {imgUrl && (
                  <Image
                    source={{ uri: imgUrl }}
                    style={styles.postImage}
                    contentFit="cover"
                  />
                )}

                <View style={styles.actionsRow}>
                  <View style={styles.actionsLeft}>
                    <Pressable onPress={() => void toggleLike(item)} style={styles.actionBtn}>
                      <Ionicons
                        name={item.likedByMe ? 'heart' : 'heart-outline'}
                        size={22}
                        color={item.likedByMe ? tokens.danger : tokens.textPrimary}
                      />
                      <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>{item.likesCount}</Text>
                    </Pressable>
                    <Pressable onPress={() => void openComments(item)} style={styles.actionBtn}>
                      <Ionicons name="chatbubble-outline" size={20} color={tokens.textPrimary} />
                      <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>{item.commentsCount}</Text>
                    </Pressable>
                    <Pressable onPress={() => void repost(item)} style={styles.actionBtn}>
                      <Ionicons name="repeat-outline" size={22} color={tokens.textPrimary} />
                      <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>{item.repostsCount}</Text>
                    </Pressable>
                  </View>
                  <Pressable onPress={() => void sharePost(item)} style={styles.actionBtn}>
                    <Ionicons name="share-social-outline" size={20} color={tokens.textPrimary} />
                  </Pressable>
                </View>

                <Text style={[styles.postBody, { color: tokens.textPrimary }]}>{item.body}</Text>
              </View>
            );
          }}
        />
      )}

      {/* Story Viewer Modal */}
      <Modal visible={Boolean(activeStory)} transparent animationType="fade" onRequestClose={() => setActiveStory(null)}>
        <SafeAreaView style={styles.storyModal}>
          <Pressable style={styles.storyClose} onPress={() => setActiveStory(null)}>
            <Ionicons name="close" size={28} color="#FFFFFF" />
          </Pressable>
          {activeStory && (
            <View style={styles.storyModalBody}>
              {resolveMediaUrl(activeStory.mediaUrl) && (
                <Image
                  source={{ uri: resolveMediaUrl(activeStory.mediaUrl)! }}
                  style={styles.storyModalImg}
                  contentFit="cover"
                />
              )}
              <Text style={styles.storyModalAuthor}>{activeStory.authorDisplayName ?? activeStory.authorHandle}</Text>
              <Text style={styles.storyModalCaption}>{activeStory.caption ?? ''}</Text>
              <Text style={styles.storyModalViews}>{activeStory.viewsCount} views</Text>
            </View>
          )}
        </SafeAreaView>
      </Modal>

      {/* Comments Drawer Modal */}
      <Modal visible={Boolean(commentPost)} animationType="slide" onRequestClose={() => setCommentPost(null)}>
        <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
          <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
            <Text style={{ color: tokens.textPrimary, fontSize: 17, fontWeight: '700' }}>Comments</Text>
            <Pressable onPress={() => setCommentPost(null)} style={styles.iconBtn}>
              <Ionicons name="close" size={24} color={tokens.textPrimary} />
            </Pressable>
          </View>
          <FlatList
            data={comments}
            keyExtractor={(c) => c.id}
            contentContainerStyle={{ padding: 16, gap: 10 }}
            ListEmptyComponent={<Text style={{ color: tokens.textSecondary }}>Be the first to comment!</Text>}
            renderItem={({ item }) => (
              <View style={[styles.commentCard, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
                <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 13 }}>
                  @{item.author?.profile?.handle ?? item.authorHandle ?? 'member'}
                </Text>
                <Text style={{ color: tokens.textPrimary, fontSize: 14, marginTop: 2 }}>{item.body}</Text>
              </View>
            )}
          />
          <View style={[styles.commentInputRow, { backgroundColor: tokens.surface, borderTopColor: tokens.divider }]}>
            <TextInput
              value={commentDraft}
              onChangeText={setCommentDraft}
              placeholder="Write a comment…"
              placeholderTextColor={tokens.textSecondary}
              style={[styles.commentInput, { backgroundColor: tokens.canvas, color: tokens.textPrimary, borderColor: tokens.divider }]}
            />
            <Pressable onPress={() => void submitComment()} style={[styles.sendBtn, { backgroundColor: tokens.primary }]}>
              <Ionicons name="send" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    minHeight: 56,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerIcons: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: { minWidth: 42, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  welcomeCard: { margin: 20, padding: 24, borderRadius: 12, borderWidth: 1, alignItems: 'center', gap: 12 },
  primaryBtn: { width: '100%', minHeight: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  secondaryBtn: { width: '100%', minHeight: 46, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  storiesRow: { paddingHorizontal: 12, paddingVertical: 12, gap: 12 },
  storyItem: { width: 68, alignItems: 'center', gap: 4 },
  storyRing: { width: 62, height: 62, borderRadius: 31, borderWidth: 2, padding: 2, justifyContent: 'center', alignItems: 'center' },
  storyAvatar: { width: 54, height: 54, borderRadius: 27, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  plusBadge: { position: 'absolute', right: -1, bottom: -1, width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  storyLabel: { fontSize: 11, fontWeight: '500' },
  quickRow: { paddingHorizontal: 12, paddingBottom: 10, gap: 8 },
  quickChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, borderWidth: 1 },
  postCard: { borderBottomWidth: 1, paddingBottom: 12 },
  postHeader: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 },
  avatarSm: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  postImage: { width: '100%', height: 260 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 10 },
  actionsLeft: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 36 },
  postBody: { fontSize: 14, lineHeight: 20, paddingHorizontal: 12, paddingTop: 6 },
  storyModal: { flex: 1, backgroundColor: '#0F1419', justifyContent: 'center', alignItems: 'center' },
  storyClose: { position: 'absolute', top: 48, right: 16, zIndex: 10, padding: 8 },
  storyModalBody: { width: '100%', alignItems: 'center', padding: 20, gap: 12 },
  storyModalImg: { width: '100%', height: 420, borderRadius: 12 },
  storyModalAuthor: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  storyModalCaption: { color: '#E2E8F0', fontSize: 15, textAlign: 'center' },
  storyModalViews: { color: '#94A3B8', fontSize: 12 },
  commentCard: { padding: 12, borderRadius: 8, borderWidth: 1 },
  commentInputRow: { flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: 1, alignItems: 'center' },
  commentInput: { flex: 1, minHeight: 44, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12 },
  sendBtn: { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
