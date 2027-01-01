import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ZoomleLogo } from '../../src/components/ZoomleLogo';
import { useThemeTokens } from '../../src/hooks/useThemeTokens';
import { MOBILE_STRINGS, type SupportedLocale } from '../../src/localization';
import { saveAuthTokens } from '../../src/security/secureStorage';
import { apiFetch, resolveMediaUrl } from '../../src/services/apiClient';
import { useAuthStore } from '../../src/store/useAuthStore';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

const SCREEN_W = Dimensions.get('window').width;

interface StoryRow {
  id: string;
  authorHandle: string | null;
  authorDisplayName: string | null;
  authorAvatarUrl?: string | null;
  caption: string | null;
  mediaUrl: string | null;
  viewsCount: number;
}

interface FeedPost {
  id: string;
  authorId: string;
  authorHandle: string;
  authorDisplayName: string;
  authorAvatarUrl?: string | null;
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
  authorId?: string;
  body: string;
  authorHandle?: string;
  author?: { profile?: { handle?: string; displayName?: string } };
  createdAt: string;
}

function relativeTime(iso: string): string {
  const diffM = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (diffM < 60) return `${diffM}m`;
  const diffH = Math.floor(diffM / 60);
  if (diffH < 24) return `${diffH}h`;
  return `${Math.floor(diffH / 24)}d`;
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
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  const [commentPost, setCommentPost] = useState<FeedPost | null>(null);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [commentDraft, setCommentDraft] = useState('');
  const [menuPost, setMenuPost] = useState<FeedPost | null>(null);
  const [editPost, setEditPost] = useState<FeedPost | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const loadFeed = useCallback(async (cursor?: string) => {
    const qs = cursor
      ? `?mode=home&limit=18&cursor=${encodeURIComponent(cursor)}`
      : '?mode=home&limit=18';
    const res = await apiFetch<{ data: FeedPost[]; pagination: { nextCursor: string | null } }>(
      `/feed${qs}`,
    );
    setPosts((prev) => (cursor ? [...prev, ...res.data] : res.data));
    setNextCursor(res.pagination.nextCursor);
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      const me = await apiFetch<{
        data: { id: string; handle: string; displayName: string; avatarUrl?: string | null; preferredLanguage: SupportedLocale };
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
      setPosts([]);
      setStories([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadFeed, setLocale, setUser]);

  // Reload feed cleanly whenever root auto-login sets `user`
  useEffect(() => {
    if (user) {
      void bootstrap();
    } else {
      setLoading(false);
    }
  }, [user?.id, bootstrap]);

  const enterDemo = async () => {
    setLoading(true);
    try {
      const demo = await apiFetch<{
        data: {
          accessToken: string;
          refreshToken: string;
          user: { id: string; handle: string; displayName: string; avatarUrl?: string | null; preferredLanguage: SupportedLocale };
        };
      }>('/auth/demo-session', { method: 'POST' });
      await saveAuthTokens(demo.data.accessToken, demo.data.refreshToken);
      setUser(demo.data.user);
      setLocale(demo.data.user.preferredLanguage);
    } catch {
      Alert.alert('Demo unavailable', 'Please sign in with your account.');
      setLoading(false);
    }
  };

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
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to like post');
    }
  };

  const repost = async (post: FeedPost) => {
    try {
      await apiFetch(`/posts/${post.id}/repost`, { method: 'POST' });
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, repostsCount: p.repostsCount + 1 } : p)),
      );
      Alert.alert('Reposted', 'Shared to your followers feed.');
    } catch (err) {
      Alert.alert('Repost failed', err instanceof Error ? err.message : 'Unable to repost');
    }
  };

  const confirmDeletePost = (post: FeedPost) => {
    setMenuPost(null);
    Alert.alert('Delete post?', 'This post will be removed from Zoomlefly.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void apiFetch(`/posts/${post.id}`, { method: 'DELETE' })
            .then(() => setPosts((prev) => prev.filter((p) => p.id !== post.id)))
            .catch((err) => Alert.alert('Delete failed', err instanceof Error ? err.message : 'Error'));
        },
      },
    ]);
  };

  const saveEditPost = async () => {
    if (!editPost || !editDraft.trim()) return;
    try {
      await apiFetch(`/posts/${editPost.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ body: editDraft.trim() }),
      });
      setPosts((prev) => prev.map((p) => (p.id === editPost.id ? { ...p, body: editDraft.trim() } : p)));
      setEditPost(null);
    } catch (err) {
      Alert.alert('Update failed', err instanceof Error ? err.message : 'Error');
    }
  };

  const reportPost = async (post: FeedPost) => {
    setMenuPost(null);
    try {
      await apiFetch('/reports', {
        method: 'POST',
        body: JSON.stringify({ targetType: 'post', targetId: post.id, reason: 'spam' }),
      });
      Alert.alert('Reported', 'Submitted to admin moderation.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Report failed');
    }
  };

  const deleteComment = async (cid: string) => {
    if (!commentPost) return;
    try {
      await apiFetch(`/comments/${cid}`, { method: 'DELETE' });
      setComments((prev) => prev.filter((c) => c.id !== cid));
      setPosts((prev) =>
        prev.map((p) => (p.id === commentPost.id ? { ...p, commentsCount: Math.max(0, p.commentsCount - 1) } : p)),
      );
    } catch (err) {
      Alert.alert('Delete failed', err instanceof Error ? err.message : 'Error');
    }
  };

  const sharePost = async (post: FeedPost) => {
    void apiFetch(`/posts/${post.id}/share`, { method: 'POST' }).catch(() => undefined);
    await Share.share({ message: `@${post.authorHandle}: ${post.body} — Zoomlefly` }).catch(() => undefined);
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
    router.push(`/stories?storyId=${s.id}`);
  };

  const myAvatar = user?.avatarUrl ? resolveMediaUrl(user.avatarUrl) : null;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]} edges={['top']}>
      {/* Instagram-clean monochrome top bar */}
      <View
        style={[
          styles.header,
          { backgroundColor: tokens.surface, borderBottomColor: tokens.divider },
        ]}
      >
        <ZoomleLogo size={26} />
        <View style={styles.headerIcons}>
          <Pressable accessibilityLabel="Search" style={styles.iconBtn} onPress={() => router.push('/search')}>
            <Ionicons name="search-outline" size={22} color={tokens.textPrimary} />
          </Pressable>
          <Pressable accessibilityLabel="Activity" style={styles.iconBtn} onPress={() => router.push('/notifications')}>
            <Ionicons name="heart-outline" size={23} color={tokens.textPrimary} />
          </Pressable>
          <Pressable accessibilityLabel="Messages" style={styles.iconBtn} onPress={() => router.push('/messages')}>
            <Ionicons name="paper-plane-outline" size={22} color={tokens.textPrimary} />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.textPrimary} size="large" />
        </View>
      ) : !user ? (
        <View style={styles.welcomeWrap}>
          <View style={[styles.welcomeCard, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
            <ZoomleLogo size={46} showText={false} />
            <Text style={{ color: tokens.textPrimary, fontSize: 24, fontWeight: '800', letterSpacing: -0.6 }}>
              {t.auth.welcomeTitle}
            </Text>
            <Text style={{ color: tokens.textSecondary, fontSize: 13, lineHeight: 19, textAlign: 'center' }}>
              {t.auth.welcomeSub}
            </Text>
            <Pressable
              onPress={() => void enterDemo()}
              style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}
            >
              <Text style={{ color: tokens.onPrimary, fontWeight: '700', fontSize: 14 }}>{t.auth.demoContinue}</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/(auth)/login')}
              style={[styles.secondaryBtn, { borderColor: tokens.divider }]}
            >
              <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 14 }}>{t.auth.signIn}</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/(auth)/register')} style={{ paddingVertical: 6 }}>
              <Text style={{ color: tokens.textSecondary, fontWeight: '600', fontSize: 13 }}>{t.auth.newHere}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          initialNumToRender={5}
          maxToRenderPerBatch={5}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          contentContainerStyle={{ paddingBottom: 70 }}
          refreshControl={
            <RefreshControl
              tintColor={tokens.textPrimary}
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
            <View style={{ borderBottomWidth: 0.75, borderBottomColor: tokens.divider }}>
              {/* Tight Instagram Stories Strip */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.storiesRow}
              >
                <Pressable onPress={() => router.push('/stories?mode=create')} style={styles.storyItem}>
                  <View style={[styles.storyRing, { borderColor: tokens.divider }]}>
                    {myAvatar ? (
                      <Image source={{ uri: myAvatar }} style={styles.storyAvatar} contentFit="cover" />
                    ) : (
                      <View style={[styles.storyAvatar, { backgroundColor: tokens.elevated }]}>
                        <Ionicons name="person" size={24} color={tokens.textSecondary} />
                      </View>
                    )}
                    <View
                      style={[
                        styles.plusBadge,
                        { backgroundColor: tokens.primary, borderColor: tokens.surface },
                      ]}
                    >
                      <Ionicons name="add" size={12} color={tokens.onPrimary} />
                    </View>
                  </View>
                  <Text numberOfLines={1} style={[styles.storyLabel, { color: tokens.textSecondary }]}>
                    {t.yourStory}
                  </Text>
                </Pressable>

                {stories.slice(0, 14).map((s) => {
                  const thumb = resolveMediaUrl(s.authorAvatarUrl ?? s.mediaUrl);
                  return (
                    <Pressable key={s.id} onPress={() => openStory(s)} style={styles.storyItem}>
                      <View style={[styles.storyRing, { borderColor: tokens.textPrimary }]}>
                        {thumb ? (
                          <Image source={{ uri: thumb }} style={styles.storyAvatar} contentFit="cover" />
                        ) : (
                          <View style={[styles.storyAvatar, { backgroundColor: tokens.elevated }]}>
                            <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 16 }}>
                              {(s.authorDisplayName ?? 'Z')[0]}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text numberOfLines={1} style={[styles.storyLabel, { color: tokens.textPrimary }]}>
                        {(s.authorDisplayName ?? 'Member').split(' ')[0]}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Slim monochrome ecosystem shortcuts */}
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
                  { label: t.ecosystem.subscriptions, icon: 'star-outline' as const, route: '/subscriptions' as const },
                ].map((q) => (
                  <Pressable
                    key={q.route}
                    onPress={() => router.push(q.route)}
                    style={[styles.quickChip, { backgroundColor: tokens.elevated, borderColor: tokens.divider }]}
                  >
                    <Ionicons name={q.icon} size={13} color={tokens.textPrimary} />
                    <Text style={{ color: tokens.textPrimary, fontSize: 11, fontWeight: '600' }}>{q.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          }
          renderItem={({ item }) => {
            const imgUrl = item.media?.[0] ? resolveMediaUrl(item.media[0].url) : null;
            const authorPic = item.authorAvatarUrl ? resolveMediaUrl(item.authorAvatarUrl) : null;
            const isSaved = savedIds.has(item.id);
            return (
              <View style={[styles.postCard, { borderBottomColor: tokens.divider }]}>
                {/* Tight Instagram Post Header */}
                <View style={styles.postHeader}>
                  <Pressable
                    onPress={() => router.push(`/u/${item.authorHandle}`)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}
                  >
                    <View style={[styles.avatarSmRing, { borderColor: tokens.divider }]}>
                      {authorPic ? (
                        <Image source={{ uri: authorPic }} style={styles.avatarSm} contentFit="cover" />
                      ) : (
                        <View style={[styles.avatarSm, { backgroundColor: tokens.elevated, alignItems: 'center', justifyContent: 'center' }]}>
                          <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 12 }}>
                            {(item.authorDisplayName || item.authorHandle)[0]?.toUpperCase()}
                          </Text>
                        </View>
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 13 }}>
                          {item.authorHandle}
                        </Text>
                        <Ionicons name="checkmark-circle" size={13} color={tokens.textPrimary} />
                        <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>
                          · {relativeTime(item.createdAt)}
                        </Text>
                      </View>
                      <Text style={{ color: tokens.textSecondary, fontSize: 11 }}>{item.authorDisplayName}</Text>
                    </View>
                  </Pressable>
                  <Pressable
                    accessibilityLabel="Post options"
                    onPress={() => setMenuPost(item)}
                    style={{ padding: 6 }}
                  >
                    <Ionicons name="ellipsis-vertical" size={18} color={tokens.textPrimary} />
                  </Pressable>
                </View>

                {/* Full-bleed edge-to-edge editorial photograph (no borders, no dead space!) */}
                {imgUrl && (
                  <Pressable onPress={() => void toggleLike(item)}>
                    <Image
                      source={{ uri: imgUrl }}
                      style={[styles.postImage, { backgroundColor: tokens.elevated }]}
                      contentFit="cover"
                      transition={200}
                    />
                  </Pressable>
                )}

                {/* Compact Instagram Action Bar */}
                <View style={styles.actionsRow}>
                  <View style={styles.actionsLeft}>
                    <Pressable onPress={() => void toggleLike(item)} style={styles.actionBtn}>
                      <Ionicons
                        name={item.likedByMe ? 'heart' : 'heart-outline'}
                        size={24}
                        color={item.likedByMe ? tokens.like : tokens.textPrimary}
                      />
                    </Pressable>
                    <Pressable onPress={() => void openComments(item)} style={styles.actionBtn}>
                      <Ionicons name="chatbubble-outline" size={22} color={tokens.textPrimary} />
                    </Pressable>
                    <Pressable onPress={() => void repost(item)} style={styles.actionBtn}>
                      <Ionicons name="repeat-outline" size={24} color={tokens.textPrimary} />
                    </Pressable>
                    <Pressable onPress={() => void sharePost(item)} style={styles.actionBtn}>
                      <Ionicons name="paper-plane-outline" size={22} color={tokens.textPrimary} />
                    </Pressable>
                  </View>
                  <Pressable
                    onPress={() =>
                      setSavedIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(item.id)) next.delete(item.id);
                        else next.add(item.id);
                        return next;
                      })
                    }
                    style={styles.actionBtn}
                  >
                    <Ionicons
                      name={isSaved ? 'bookmark' : 'bookmark-outline'}
                      size={22}
                      color={tokens.textPrimary}
                    />
                  </Pressable>
                </View>

                <Text style={[styles.likesText, { color: tokens.textPrimary }]}>
                  {item.likesCount.toLocaleString()} likes
                </Text>

                {/* Inline username + caption (Instagram style, tight leading!) */}
                <Pressable onPress={() => router.push(`/post/${item.id}`)}>
                  <Text style={[styles.postBody, { color: tokens.textPrimary }]} numberOfLines={3}>
                    <Text style={{ fontWeight: '700' }}>{item.authorHandle} </Text>
                    {item.body}
                  </Text>
                </Pressable>

                {item.commentsCount > 0 && (
                  <Pressable onPress={() => void openComments(item)} style={{ paddingHorizontal: 12, paddingTop: 2 }}>
                    <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>
                      View all {item.commentsCount} comments
                    </Text>
                  </Pressable>
                )}
              </View>
            );
          }}
        />
      )}

      {/* Comments Drawer Modal */}
      <Modal visible={Boolean(menuPost)} transparent animationType="fade" onRequestClose={() => setMenuPost(null)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setMenuPost(null)}>
          <View style={[styles.sheetCard, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
            {menuPost && user?.id === menuPost.authorId && (
              <>
                <Pressable
                  style={[styles.sheetRow, { borderBottomColor: tokens.divider }]}
                  onPress={() => {
                    const p = menuPost;
                    setMenuPost(null);
                    setEditDraft(p.body);
                    setEditPost(p);
                  }}
                >
                  <Ionicons name="create-outline" size={19} color={tokens.textPrimary} />
                  <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 15 }}>Edit caption</Text>
                </Pressable>
                <Pressable
                  style={[styles.sheetRow, { borderBottomColor: tokens.divider }]}
                  onPress={() => confirmDeletePost(menuPost)}
                >
                  <Ionicons name="trash-outline" size={19} color={tokens.danger} />
                  <Text style={{ color: tokens.danger, fontWeight: '700', fontSize: 15 }}>Delete post</Text>
                </Pressable>
              </>
            )}
            {menuPost && (
              <>
                <Pressable
                  style={[styles.sheetRow, { borderBottomColor: tokens.divider }]}
                  onPress={() => {
                    const id = menuPost.id;
                    setMenuPost(null);
                    router.push(`/post/${id}`);
                  }}
                >
                  <Ionicons name="chatbubbles-outline" size={19} color={tokens.textPrimary} />
                  <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 15 }}>Open post &amp; replies</Text>
                </Pressable>
                <Pressable
                  style={[styles.sheetRow, { borderBottomColor: tokens.divider }]}
                  onPress={() => {
                    const p = menuPost;
                    setMenuPost(null);
                    void sharePost(p);
                  }}
                >
                  <Ionicons name="share-outline" size={19} color={tokens.textPrimary} />
                  <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 15 }}>Share</Text>
                </Pressable>
              </>
            )}
            {menuPost && user?.id !== menuPost.authorId && (
              <Pressable style={[styles.sheetRow, { borderBottomColor: tokens.divider }]} onPress={() => void reportPost(menuPost)}>
                <Ionicons name="flag-outline" size={19} color={tokens.danger} />
                <Text style={{ color: tokens.danger, fontWeight: '600', fontSize: 15 }}>Report post</Text>
              </Pressable>
            )}
            <Pressable style={styles.sheetRow} onPress={() => setMenuPost(null)}>
              <Text style={{ color: tokens.textSecondary, fontWeight: '600', fontSize: 14 }}>Cancel</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      <Modal visible={Boolean(editPost)} transparent animationType="fade" onRequestClose={() => setEditPost(null)}>
        <View style={styles.sheetBackdrop}>
          <View style={[styles.sheetCard, { backgroundColor: tokens.surface, borderColor: tokens.divider, padding: 16, gap: 10 }]}>
            <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 16 }}>Edit caption</Text>
            <TextInput
              value={editDraft}
              onChangeText={setEditDraft}
              multiline
              style={[styles.commentInput, { minHeight: 84, borderRadius: 10, paddingVertical: 10, backgroundColor: tokens.elevated, color: tokens.textPrimary, borderColor: tokens.divider }]}
            />
            <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end' }}>
              <Pressable onPress={() => setEditPost(null)} style={{ paddingHorizontal: 14, paddingVertical: 10 }}>
                <Text style={{ color: tokens.textSecondary, fontWeight: '600' }}>Cancel</Text>
              </Pressable>
              <Pressable onPress={() => void saveEditPost()} style={{ paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8, backgroundColor: tokens.primary }}>
                <Text style={{ color: tokens.onPrimary, fontWeight: '700' }}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(commentPost)} animationType="slide" onRequestClose={() => setCommentPost(null)}>
        <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
          <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
            <Text style={{ color: tokens.textPrimary, fontSize: 16, fontWeight: '700' }}>Comments</Text>
            <Pressable onPress={() => setCommentPost(null)} style={styles.iconBtn}>
              <Ionicons name="close" size={24} color={tokens.textPrimary} />
            </Pressable>
          </View>
          <FlatList
            data={comments}
            keyExtractor={(c) => c.id}
            contentContainerStyle={{ padding: 12, gap: 10 }}
            ListEmptyComponent={<Text style={{ color: tokens.textSecondary }}>Be the first to comment.</Text>}
            renderItem={({ item }) => (
              <View style={[styles.commentCard, { borderBottomColor: tokens.divider, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 12 }}>
                    @{item.author?.profile?.handle ?? item.authorHandle ?? 'member'}
                  </Text>
                  <Text style={{ color: tokens.textPrimary, fontSize: 14, marginTop: 2 }}>{item.body}</Text>
                </View>
                {user?.id && item.authorId === user.id && (
                  <Pressable onPress={() => void deleteComment(item.id)} hitSlop={8}>
                    <Ionicons name="trash-outline" size={17} color={tokens.danger} />
                  </Pressable>
                )}
              </View>
            )}
          />
          <View style={[styles.commentInputRow, { backgroundColor: tokens.surface, borderTopColor: tokens.divider }]}>
            <TextInput
              value={commentDraft}
              onChangeText={setCommentDraft}
              placeholder="Add a comment…"
              placeholderTextColor={tokens.textSecondary}
              style={[styles.commentInput, { backgroundColor: tokens.elevated, color: tokens.textPrimary, borderColor: tokens.divider }]}
            />
            <Pressable onPress={() => void submitComment()} style={[styles.sendBtn, { backgroundColor: tokens.primary }]}>
              <Ionicons name="arrow-up" size={18} color={tokens.onPrimary} />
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
    height: 48,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  iconBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  welcomeWrap: { flex: 1, justifyContent: 'center', padding: 20 },
  welcomeCard: { padding: 24, borderRadius: 16, borderWidth: 1, alignItems: 'center', gap: 12 },
  primaryBtn: { width: '100%', height: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  secondaryBtn: { width: '100%', height: 44, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  storiesRow: { paddingHorizontal: 10, paddingTop: 8, paddingBottom: 6, gap: 10 },
  storyItem: { width: 66, alignItems: 'center', gap: 3 },
  storyRing: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, padding: 2, justifyContent: 'center', alignItems: 'center' },
  storyAvatar: { width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  plusBadge: { position: 'absolute', right: 0, bottom: 0, width: 19, height: 19, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  storyLabel: { fontSize: 11, fontWeight: '500' },
  quickRow: { paddingHorizontal: 10, paddingBottom: 8, gap: 6 },
  quickChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, borderWidth: 0.75 },
  postCard: { borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 10 },
  postHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8, gap: 8 },
  avatarSmRing: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, padding: 1, overflow: 'hidden' },
  avatarSm: { width: '100%', height: '100%', borderRadius: 16 },
  postImage: { width: SCREEN_W, height: Math.round(SCREEN_W * 1.05) },
  actionsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingTop: 6 },
  actionsLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  actionBtn: { minWidth: 28, minHeight: 30, alignItems: 'center', justifyContent: 'center' },
  likesText: { fontSize: 13, fontWeight: '700', paddingHorizontal: 12, paddingTop: 2, fontVariant: ['tabular-nums'] },
  postBody: { fontSize: 13, lineHeight: 18, paddingHorizontal: 12, paddingTop: 2 },
  commentCard: { paddingVertical: 8, borderBottomWidth: 0.75 },
  commentInputRow: { flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 0.75, alignItems: 'center' },
  commentInput: { flex: 1, minHeight: 40, borderRadius: 20, borderWidth: 0.75, paddingHorizontal: 14 },
  sendBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end', padding: 12 },
  sheetCard: { borderRadius: 16, borderWidth: 0.75, overflow: 'hidden' },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 0.5 },
});
