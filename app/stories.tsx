import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import { apiFetch, MobileApiError, resolveMediaUrl } from '../src/services/apiClient';
import { useAuthStore } from '../src/store/useAuthStore';
import { useZoraStore } from '../src/store/useZoraStore';

interface StoryRow {
  id: string;
  authorId: string;
  authorHandle: string | null;
  authorDisplayName: string | null;
  authorAvatarUrl?: string | null;
  caption: string | null;
  mediaUrl: string | null;
  viewsCount: number;
  expiresAt: string;
}

function expiresLabel(iso: string): string {
  const diffH = Math.max(1, Math.round((new Date(iso).getTime() - Date.now()) / 3_600_000));
  if (diffH >= 24) return `${Math.round(diffH / 24)}d left`;
  return `${diffH}h left`;
}

export default function StoriesScreen() {
  const { mode: initialMode, storyId } = useLocalSearchParams<{ mode?: string; storyId?: string }>();
  const { tokens } = useThemeTokens();
  const me = useAuthStore((s) => s.user);

  const [mode, setMode] = useState<'view' | 'create'>(initialMode === 'create' ? 'create' : 'view');
  useEffect(() => {
    if (initialMode === 'create') setMode('create');
    else if (storyId) setMode('view');
  }, [initialMode, storyId]);
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(true);

  // Composer state (S01 Story Creation & Preview)
  const [caption, setCaption] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'followers'>('public');
  const [pickedUri, setPickedUri] = useState<string | null>(null);
  const [pickedBase64, setPickedBase64] = useState<string | null>(null);
  const [pickedMime, setPickedMime] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showViewers, setShowViewers] = useState(false);
  const [viewers, setViewers] = useState<Array<{ viewerId: string; handle: string; displayName: string; avatarUrl: string | null; viewedAt: string }>>([]);
  const [viewersLoading, setViewersLoading] = useState(false);

  const loadStories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data: StoryRow[] }>('/stories');
      setStories(res.data);
      if (storyId) {
        const idx = res.data.findIndex((s) => s.id === storyId);
        if (idx >= 0) setActiveIdx(idx);
      }
    } catch {
      setStories([]);
    } finally {
      setLoading(false);
    }
  }, [storyId]);

  useEffect(() => {
    void loadStories();
  }, [loadStories]);

  const activeStory = stories[activeIdx] ?? null;

  // Record story view whenever active story changes (S02)
  useEffect(() => {
    if (mode !== 'view' || !activeStory) return;
    setProgress(0);
    void apiFetch(`/stories/${activeStory.id}/view`, { method: 'POST' }).catch(() => undefined);
  }, [mode, activeStory?.id]);

  // Smooth 15-second auto-advance (auto-swipe) timer per story when unpaused
  useEffect(() => {
    if (mode !== 'view' || !activeStory || paused) return;
    const tickMs = 100;
    const step = (tickMs / 15_000) * 100;
    const id = setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          setActiveIdx((cur) => {
            if (cur + 1 < stories.length) return cur + 1;
            router.back();
            return cur;
          });
          return 0;
        }
        return prev + step;
      });
    }, tickMs);
    return () => clearInterval(id);
  }, [mode, activeStory?.id, paused, stories.length]);

  const swipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 18 || g.dy > 24,
        onPanResponderRelease: (_, g) => {
          if (g.dx < -45) {
            setActiveIdx((cur) => {
              if (cur + 1 < stories.length) return cur + 1;
              router.back();
              return cur;
            });
          } else if (g.dx > 45) {
            setActiveIdx((cur) => Math.max(0, cur - 1));
          } else if (g.dy > 90) {
            router.back();
          }
        },
      }),
    [stories.length],
  );

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.72,
      base64: true,
    });
    if (!res.canceled && res.assets[0]) {
      setPickedUri(res.assets[0].uri);
      setPickedBase64(res.assets[0].base64 ?? null);
      setPickedMime(res.assets[0].mimeType === 'image/png' ? 'image/png' : 'image/jpeg');
    }
  };

  const publishStory = async () => {
    setError(null);
    if (!caption.trim() && !pickedBase64) {
      setError('Add a photo or caption to share a story.');
      return;
    }
    setPublishing(true);
    try {
      let mediaAssetId: string | undefined;
      if (pickedBase64) {
        const up = await apiFetch<{ data: { id: string } }>('/media/upload', {
          method: 'POST',
          body: JSON.stringify({
            filename: `story.${pickedMime === 'image/png' ? 'png' : 'jpg'}`,
            contentType: pickedMime,
            dataBase64: pickedBase64,
            visibility: 'public',
          }),
        });
        mediaAssetId = up.data.id;
      }
      await apiFetch('/stories', {
        method: 'POST',
        body: JSON.stringify({
          ...(caption.trim() ? { caption: caption.trim() } : {}),
          ...(mediaAssetId ? { mediaAssetId } : {}),
          visibility,
        }),
      });
      setCaption('');
      setPickedUri(null);
      setPickedBase64(null);
      await loadStories();
      setActiveIdx(0);
      setMode('view');
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Unable to publish story.');
    } finally {
      setPublishing(false);
    }
  };

  const openViewers = async () => {
    if (!activeStory) return;
    setPaused(true);
    setShowViewers(true);
    setViewersLoading(true);
    try {
      const r = await apiFetch<{ data: Array<{ viewerId: string; handle: string; displayName: string; avatarUrl: string | null; viewedAt: string }> }>(`/stories/${activeStory.id}/views`);
      setViewers(r.data);
    } catch {
      setViewers([]);
    } finally {
      setViewersLoading(false);
    }
  };

  const deleteOwnStory = () => {
    if (!activeStory) return;
    Alert.alert('Delete story?', 'This story will be removed immediately.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void apiFetch(`/stories/${activeStory.id}`, { method: 'DELETE' })
            .then(() => {
              const next = stories.filter((s) => s.id !== activeStory.id);
              setStories(next);
              if (next.length === 0) router.back();
              else setActiveIdx((cur) => Math.min(cur, next.length - 1));
            })
            .catch(() => Alert.alert('Error', 'Unable to delete story.'));
        },
      },
    ]);
  };

  if (mode === 'create') {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
        <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
          <Pressable accessibilityLabel="Back" onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="close" size={24} color={tokens.textPrimary} />
          </Pressable>
          <Text style={[styles.title, { color: tokens.textPrimary }]}>New Story</Text>
          {stories.length > 0 && (
            <Pressable onPress={() => setMode('view')} style={{ paddingHorizontal: 8 }}>
              <Text style={{ color: tokens.textSecondary, fontWeight: '600', fontSize: 13 }}>View</Text>
            </Pressable>
          )}
        </View>
        <ScrollView contentContainerStyle={{ padding: 14, gap: 12 }}>
          {error && <Text style={{ color: tokens.danger, fontSize: 13 }}>{error}</Text>}

          <View style={[styles.storyPreviewCard, { backgroundColor: '#0A0A0A', borderColor: tokens.divider }]}>
            {pickedUri ? (
              <Image source={{ uri: pickedUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : (
              <View style={styles.storyPreviewEmpty}>
                <Ionicons name="images-outline" size={38} color="rgba(255,255,255,0.5)" />
                <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13 }}>Story Preview (24h)</Text>
              </View>
            )}
            {caption.trim().length > 0 && (
              <View style={styles.previewCaptionWrap}>
                <Text style={styles.previewCaptionText}>{caption.trim()}</Text>
              </View>
            )}
          </View>

          <Pressable onPress={() => void pickPhoto()} style={[styles.mediaBtn, { borderColor: tokens.divider, backgroundColor: tokens.surface }]}>
            <Ionicons name="image-outline" size={20} color={tokens.textPrimary} />
            <Text style={{ color: tokens.textPrimary, fontWeight: '600' }}>
              {pickedUri ? 'Change story photo' : 'Choose photo from gallery'}
            </Text>
          </Pressable>

          <TextInput
            value={caption}
            onChangeText={setCaption}
            placeholder="Write a story caption…"
            placeholderTextColor={tokens.textSecondary}
            maxLength={500}
            multiline
            style={[styles.captionInput, { backgroundColor: tokens.surface, borderColor: tokens.divider, color: tokens.textPrimary }]}
          />

          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['public', 'followers'] as const).map((v) => (
              <Pressable
                key={v}
                onPress={() => setVisibility(v)}
                style={[
                  styles.chip,
                  {
                    borderColor: visibility === v ? tokens.primary : tokens.divider,
                    backgroundColor: visibility === v ? tokens.selectedSurface : tokens.surface,
                  },
                ]}
              >
                <Text style={{ color: visibility === v ? tokens.textPrimary : tokens.textSecondary, fontWeight: '700', fontSize: 12 }}>
                  {v === 'public' ? 'PUBLIC' : 'FOLLOWERS ONLY'}
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable
            disabled={publishing}
            onPress={() => void publishStory()}
            style={[styles.publishBtn, { backgroundColor: tokens.primary }]}
          >
            {publishing ? (
              <ActivityIndicator color={tokens.onPrimary} />
            ) : (
              <Text style={{ color: tokens.onPrimary, fontWeight: '700', fontSize: 14 }}>Share 24h Story</Text>
            )}
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.viewerRoot}>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#FFFFFF" size="large" />
        </View>
      ) : !activeStory ? (
        <View style={styles.center}>
          <Text style={{ color: '#FFFFFF', fontSize: 14, marginBottom: 12 }}>No active stories.</Text>
          <Pressable onPress={() => setMode('create')} style={styles.viewerActionBtn}>
            <Text style={{ color: '#000000', fontWeight: '700' }}>Create a Story</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {/* Segmented progress bars */}
          <View style={styles.progressRow}>
            {stories.map((s, idx) => (
              <View key={s.id} style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: idx < activeIdx ? '100%' : idx === activeIdx ? `${progress}%` : '0%' },
                  ]}
                />
              </View>
            ))}
          </View>

          {/* Header controls */}
          <View style={styles.viewerHeader}>
            <Pressable
              onPress={() => {
                if (activeStory.authorHandle) router.push(`/u/${activeStory.authorHandle}`);
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}
            >
              {activeStory.authorAvatarUrl ? (
                <Image source={{ uri: resolveMediaUrl(activeStory.authorAvatarUrl)! }} style={styles.viewerAvatar} contentFit="cover" />
              ) : (
                <View style={[styles.viewerAvatar, { backgroundColor: '#262626', alignItems: 'center', justifyContent: 'center' }]}>
                  <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
                    {(activeStory.authorDisplayName ?? 'Z')[0]}
                  </Text>
                </View>
              )}
              <View>
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
                  {activeStory.authorDisplayName ?? activeStory.authorHandle ?? 'Member'}
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 11 }}>
                  {Math.max(1, Math.ceil(((100 - progress) / 100) * 15))}s · {expiresLabel(activeStory.expiresAt)} · {activeStory.viewsCount} views
                </Text>
              </View>
            </Pressable>
            <Pressable accessibilityLabel="Open Zora AI" onPress={() => { setPaused(true); useZoraStore.getState().setOpen(true); }} style={styles.viewerIconBtn}>
              <Ionicons name="sparkles-outline" size={18} color="#FFFFFF" />
            </Pressable>
            <Pressable accessibilityLabel="Create story" onPress={() => setMode('create')} style={styles.viewerIconBtn}>
              <Ionicons name="add" size={24} color="#FFFFFF" />
            </Pressable>
            <Pressable accessibilityLabel={paused ? 'Resume' : 'Pause'} onPress={() => setPaused((v) => !v)} style={styles.viewerIconBtn}>
              <Ionicons name={paused ? 'play' : 'pause'} size={18} color="#FFFFFF" />
            </Pressable>
            {me?.id === activeStory.authorId && (
              <>
                <Pressable accessibilityLabel="View story viewers" onPress={() => void openViewers()} style={styles.viewerIconBtn}>
                  <Ionicons name="eye-outline" size={19} color="#FFFFFF" />
                </Pressable>
                <Pressable accessibilityLabel="Delete story" onPress={deleteOwnStory} style={styles.viewerIconBtn}>
                  <Ionicons name="trash-outline" size={18} color="#EF4444" />
                </Pressable>
              </>
            )}
            <Pressable accessibilityLabel="Close" onPress={() => router.back()} style={styles.viewerIconBtn}>
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </Pressable>
          </View>

          {/* Media + swipe & left/right tap zones */}
          <View style={styles.stage} {...swipeResponder.panHandlers}>
            {resolveMediaUrl(activeStory.mediaUrl) ? (
              <Image
                source={{ uri: resolveMediaUrl(activeStory.mediaUrl)! }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
            ) : (
              <View style={[StyleSheet.absoluteFill, { backgroundColor: '#141414', justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
                <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '700', textAlign: 'center', lineHeight: 30 }}>
                  {activeStory.caption ?? 'Story'}
                </Text>
              </View>
            )}

            <View style={styles.tapOverlay}>
              <Pressable
                accessibilityLabel="Previous story"
                style={{ flex: 1 }}
                onLongPress={() => setPaused(true)}
                onPressOut={() => setPaused(false)}
                onPress={() => setActiveIdx((cur) => Math.max(0, cur - 1))}
              />
              <Pressable
                accessibilityLabel="Next story"
                style={{ flex: 1 }}
                onLongPress={() => setPaused(true)}
                onPressOut={() => setPaused(false)}
                onPress={() => {
                  if (activeIdx + 1 < stories.length) setActiveIdx((cur) => cur + 1);
                  else router.back();
                }}
              />
            </View>

            {activeStory.mediaUrl && activeStory.caption ? (
              <View style={styles.viewerCaptionWrap}>
                <Text style={styles.viewerCaption}>{activeStory.caption}</Text>
              </View>
            ) : null}
          </View>
        </View>
      )}

      {/* Owner-only Story Viewers Modal */}
      {showViewers && (
        <View style={styles.viewersOverlay}>
          <View style={styles.viewersSheet}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 16 }}>Viewers ({viewers.length})</Text>
              <Pressable onPress={() => { setShowViewers(false); setPaused(false); }} hitSlop={10}>
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </Pressable>
            </View>
            {viewersLoading ? (
              <ActivityIndicator color="#FFFFFF" style={{ marginVertical: 16 }} />
            ) : viewers.length === 0 ? (
              <Text style={{ color: '#A3A3A3', fontSize: 13 }}>No viewers recorded yet.</Text>
            ) : (
              <ScrollView style={{ maxHeight: 280 }}>
                {viewers.map((v) => (
                  <View key={v.viewerId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 0.5, borderBottomColor: '#262626' }}>
                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#262626', alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12 }}>{v.displayName[0]?.toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 13 }}>{v.displayName}</Text>
                      <Text style={{ color: '#A3A3A3', fontSize: 11 }}>@{v.handle}</Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 0.75, gap: 6 },
  iconBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  storyPreviewCard: { height: 360, borderRadius: 14, borderWidth: 0.75, overflow: 'hidden', justifyContent: 'flex-end' },
  storyPreviewEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  previewCaptionWrap: { backgroundColor: 'rgba(0,0,0,0.6)', padding: 12 },
  previewCaptionText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600', textAlign: 'center' },
  mediaBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 10, borderWidth: 0.75 },
  captionInput: { minHeight: 84, borderWidth: 0.75, borderRadius: 10, padding: 12, textAlignVertical: 'top', fontSize: 14 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1 },
  publishBtn: { height: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  viewerRoot: { flex: 1, backgroundColor: '#000000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  viewerActionBtn: { backgroundColor: '#FFFFFF', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20 },
  progressRow: { flexDirection: 'row', gap: 4, paddingHorizontal: 10, paddingTop: 6 },
  progressTrack: { flex: 1, height: 2.5, backgroundColor: 'rgba(255,255,255,0.28)', borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#FFFFFF' },
  viewerHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8, gap: 4 },
  viewerAvatar: { width: 32, height: 32, borderRadius: 16 },
  viewerIconBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  stage: { flex: 1, marginHorizontal: 6, marginBottom: 10, borderRadius: 12, overflow: 'hidden', position: 'relative' },
  tapOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, flexDirection: 'row' },
  viewerCaptionWrap: { position: 'absolute', left: 12, right: 12, bottom: 20, backgroundColor: 'rgba(0,0,0,0.6)', padding: 10, borderRadius: 10 },
  viewerCaption: { color: '#FFFFFF', fontSize: 14, lineHeight: 19, textAlign: 'center' },
  viewersOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  viewersSheet: { backgroundColor: '#141414', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16, borderTopWidth: 1, borderTopColor: '#262626' },
});
