import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../../src/hooks/useThemeTokens';
import { apiFetch, resolveMediaUrl } from '../../src/services/apiClient';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useZoraStore } from '../../src/store/useZoraStore';

interface PostDetail {
  id: string;
  authorId: string;
  authorHandle: string;
  authorDisplayName: string;
  authorAvatarUrl?: string | null;
  body: string;
  likesCount: number;
  commentsCount: number;
  repostsCount: number;
  likedByMe?: boolean;
  createdAt: string;
  media?: Array<{ id: string; mediaKind: string; url: string }>;
  threadItems?: Array<{ id: string; body: string; threadOrder: number }>;
}

interface CommentRow {
  id: string;
  authorId?: string;
  authorHandle: string;
  authorDisplayName: string;
  body: string;
  createdAt: string;
}

/**
 * F03 — Post Detail & Threaded Replies (Light & OLED Dark monochrome).
 * Real backend API: GET /posts/:id, GET/POST /posts/:id/comments, POST/DELETE /posts/:id/like, DELETE /posts/:id, POST /reports.
 */
export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tokens } = useThemeTokens();
  const me = useAuthStore((s) => s.user);
  const [post, setPost] = useState<PostDetail | null>(null);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const [pRes, cRes] = await Promise.all([
        apiFetch<{ data: PostDetail }>(`/posts/${id}`),
        apiFetch<{ data: CommentRow[] }>(`/posts/${id}/comments`),
      ]);
      setPost(pRes.data);
      setComments(cRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load post');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleLike = async () => {
    if (!post) return;
    const wasLiked = Boolean(post.likedByMe);
    await apiFetch(`/posts/${post.id}/like`, { method: wasLiked ? 'DELETE' : 'POST' });
    setPost({
      ...post,
      likedByMe: !wasLiked,
      likesCount: Math.max(0, post.likesCount + (wasLiked ? -1 : 1)),
    });
  };

  const reportPost = async () => {
    if (!post) return;
    await apiFetch('/reports', {
      method: 'POST',
      body: JSON.stringify({ targetType: 'post', targetId: post.id, reason: 'spam' }),
    });
    Alert.alert('Reported', 'Submitted to the Super Admin moderation queue.');
  };

  const openPostMenu = () => {
    if (!post) return;
    const isOwner = Boolean(me && me.id === post.authorId);
    Alert.alert('Post options', undefined, [
      ...(isOwner
        ? [
            {
              text: 'Delete post',
              style: 'destructive' as const,
              onPress: () => {
                void apiFetch(`/posts/${post.id}`, { method: 'DELETE' })
                  .then(() => router.back())
                  .catch((err) => Alert.alert('Delete failed', err instanceof Error ? err.message : 'Error'));
              },
            },
          ]
        : [
            {
              text: 'Report post',
              style: 'destructive' as const,
              onPress: () => void reportPost(),
            },
          ]),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const deleteComment = async (cid: string) => {
    if (!post) return;
    try {
      await apiFetch(`/comments/${cid}`, { method: 'DELETE' });
      setComments((prev) => prev.filter((c) => c.id !== cid));
      setPost({ ...post, commentsCount: Math.max(0, post.commentsCount - 1) });
    } catch (err) {
      Alert.alert('Delete failed', err instanceof Error ? err.message : 'Error');
    }
  };

  const sendComment = async () => {
    if (!post || !draft.trim() || sending) return;
    setSending(true);
    try {
      const res = await apiFetch<{ data: CommentRow }>(`/posts/${post.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body: draft.trim() }),
      });
      setComments((prev) => [...prev, res.data]);
      setPost({ ...post, commentsCount: post.commentsCount + 1 });
      setDraft('');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not post comment');
    } finally {
      setSending(false);
    }
  };

  const firstImg = post?.media?.find((m) => m.mediaKind === 'image');
  const imgUrl = resolveMediaUrl(firstImg?.url);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { borderBottomColor: tokens.divider }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={tokens.textPrimary} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: tokens.textPrimary }]}>Post</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable accessibilityLabel="Open Zora AI" onPress={() => useZoraStore.getState().setOpen(true)} hitSlop={10}>
            <Ionicons name="sparkles-outline" size={20} color={tokens.textPrimary} />
          </Pressable>
          <Pressable accessibilityLabel="Post options" onPress={openPostMenu} hitSlop={10}>
            <Ionicons name="ellipsis-vertical" size={20} color={tokens.textPrimary} />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.primary} />
        </View>
      ) : error || !post ? (
        <View style={styles.center}>
          <Text style={{ color: tokens.danger }}>{error ?? 'Post not found'}</Text>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <FlatList
            data={comments}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={
              <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: tokens.divider }}>
                <Pressable
                  onPress={() => router.push(`/u/${post.authorHandle}`)}
                  style={styles.authorRow}
                >
                  <Text style={[styles.authorName, { color: tokens.textPrimary }]}>
                    {post.authorDisplayName}{' '}
                    <Text style={{ color: tokens.textSecondary, fontWeight: '400' }}>
                      @{post.authorHandle}
                    </Text>
                  </Text>
                </Pressable>
                {imgUrl && (
                  <Image
                    source={{ uri: imgUrl }}
                    style={styles.media}
                    contentFit="cover"
                  />
                )}
                <View style={styles.bodyWrap}>
                  <Text style={[styles.body, { color: tokens.textPrimary }]}>{post.body}</Text>
                  {(post.threadItems?.length ?? 0) > 1 && (
                    <View style={[styles.threadWrap, { borderLeftColor: tokens.divider }]}>
                      {post.threadItems!.slice(1).map((t) => (
                        <Text key={t.id} style={[styles.threadText, { color: tokens.textPrimary }]}>
                          {t.body}
                        </Text>
                      ))}
                    </View>
                  )}
                  <View style={styles.actions}>
                    <Pressable onPress={() => void toggleLike()} style={styles.actionBtn}>
                      <Ionicons
                        name={post.likedByMe ? 'heart' : 'heart-outline'}
                        size={22}
                        color={post.likedByMe ? tokens.like : tokens.textPrimary}
                      />
                      <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>{post.likesCount}</Text>
                    </Pressable>
                    <View style={styles.actionBtn}>
                      <Ionicons name="chatbubble-outline" size={20} color={tokens.textPrimary} />
                      <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>{post.commentsCount}</Text>
                    </View>
                  </View>
                </View>
              </View>
            }
            renderItem={({ item }) => (
              <View style={[styles.commentRow, { borderBottomColor: tokens.divider, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.commentAuthor, { color: tokens.textPrimary }]}>
                    @{item.authorHandle}
                  </Text>
                  <Text style={[styles.commentBody, { color: tokens.textPrimary }]}>{item.body}</Text>
                </View>
                {me?.id && item.authorId === me.id && (
                  <Pressable onPress={() => void deleteComment(item.id)} hitSlop={8}>
                    <Ionicons name="trash-outline" size={16} color={tokens.danger} />
                  </Pressable>
                )}
              </View>
            )}
            ListEmptyComponent={
              <Text style={[styles.empty, { color: tokens.textSecondary }]}>
                No comments yet. Start the conversation.
              </Text>
            }
          />

          <View style={[styles.composer, { borderTopColor: tokens.divider, backgroundColor: tokens.surface }]}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Add a comment…"
              placeholderTextColor={tokens.textSecondary}
              style={[styles.input, { backgroundColor: tokens.elevated, color: tokens.textPrimary }]}
            />
            <Pressable
              onPress={() => void sendComment()}
              disabled={sending || !draft.trim()}
              style={[styles.sendBtn, { backgroundColor: tokens.primary, opacity: draft.trim() ? 1 : 0.4 }]}
            >
              <Text style={{ color: tokens.onPrimary, fontWeight: '700', fontSize: 13 }}>Post</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    height: 48,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 16, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  authorRow: { paddingHorizontal: 14, paddingVertical: 10 },
  authorName: { fontSize: 14, fontWeight: '700' },
  media: { width: '100%', aspectRatio: 4 / 5 },
  bodyWrap: { padding: 14, gap: 10 },
  body: { fontSize: 15, lineHeight: 21 },
  threadWrap: { borderLeftWidth: 2, paddingLeft: 12, gap: 6 },
  threadText: { fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 20, marginTop: 4 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  commentRow: { paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  commentAuthor: { fontSize: 12, fontWeight: '700', marginBottom: 2 },
  commentBody: { fontSize: 14, lineHeight: 19 },
  empty: { padding: 20, textAlign: 'center', fontSize: 13 },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: { flex: 1, height: 40, borderRadius: 20, paddingHorizontal: 14, fontSize: 14 },
  sendBtn: { height: 40, paddingHorizontal: 16, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
