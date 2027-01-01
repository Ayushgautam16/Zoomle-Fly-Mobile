import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiFetch, resolveMediaUrl } from '../../src/services/apiClient';
import { useAuthStore } from '../../src/store/useAuthStore';

interface ReelRow {
  id: string;
  authorId: string;
  title: string;
  description: string | null;
  category: string;
  viewsCount: number;
  likesCount: number;
  likedByMe?: boolean;
  authorHandle?: string;
  authorDisplayName?: string;
  authorAvatarUrl?: string | null;
  mediaUrl: string | null;
}

function ActiveReelVideo({
  uri,
  muted,
  paused,
}: {
  uri: string;
  muted: boolean;
  paused: boolean;
}) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = muted;
    if (!paused) p.play();
  });

  useEffect(() => {
    player.muted = muted;
    if (!paused) {
      player.play();
    } else {
      player.pause();
    }
  }, [muted, paused, player]);

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      nativeControls={false}
    />
  );
}

function ReelItem({
  item,
  height,
  isActive,
  isFocused,
  muted,
  paused,
  canDelete,
  onToggleMute,
  onTogglePause,
  onToggleLike,
  onDelete,
}: {
  item: ReelRow;
  height: number;
  isActive: boolean;
  isFocused: boolean;
  muted: boolean;
  paused: boolean;
  canDelete: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onToggleLike: () => void;
  onDelete: () => void;
}) {
  const resolved = resolveMediaUrl(item.mediaUrl);
  const isVideo = Boolean(resolved && !resolved.endsWith('.png') && !resolved.endsWith('.jpeg'));
  const avatarUri = item.authorAvatarUrl ? resolveMediaUrl(item.authorAvatarUrl) : null;

  return (
    <Pressable onPress={onTogglePause} style={[styles.page, { height }]}>
      {isVideo && resolved && isActive && isFocused ? (
        <ActiveReelVideo uri={resolved} muted={muted} paused={paused} />
      ) : resolved && !isVideo ? (
        <Image source={{ uri: resolved }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000000', justifyContent: 'center', alignItems: 'center' }]}>
          <Ionicons name="videocam-outline" size={40} color="rgba(255,255,255,0.4)" />
        </View>
      )}

      {/* Top overlay: Reels title + Upload + Mute icon */}
      <View style={styles.topBar}>
        <Text style={styles.reelsHeading}>Reels</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            accessibilityLabel="Create reel"
            onPress={() => router.push('/(tabs)/create?mode=reel')}
            style={styles.circleBtn}
          >
            <Ionicons name="add" size={20} color="#FFFFFF" />
          </Pressable>
          <Pressable accessibilityLabel="Pause or play" onPress={onTogglePause} style={styles.circleBtn}>
            <Ionicons name={paused ? 'play' : 'pause'} size={18} color="#FFFFFF" />
          </Pressable>
          <Pressable accessibilityLabel="Mute or unmute" onPress={onToggleMute} style={styles.circleBtn}>
            <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      {/* Right vertical action stack — well above compact Zora button */}
      <View style={styles.rightStack}>
        <Pressable accessibilityLabel={item.likedByMe ? 'Unlike reel' : 'Like reel'} onPress={onToggleLike} style={styles.metric}>
          <Ionicons name={item.likedByMe ? 'heart' : 'heart-outline'} size={28} color={item.likedByMe ? '#FF3040' : '#FFFFFF'} />
          <Text style={styles.metricLabel}>{item.likesCount}</Text>
        </Pressable>
        <View style={styles.metric}>
          <Ionicons name="eye-outline" size={26} color="#FFFFFF" />
          <Text style={styles.metricLabel}>{item.viewsCount}</Text>
        </View>
        <Pressable
          accessibilityLabel="Share reel"
          onPress={() => void Share.share({ message: `${item.title} — Zoomlefly Reels` })}
          style={styles.metric}
        >
          <Ionicons name="paper-plane-outline" size={25} color="#FFFFFF" />
          <Text style={styles.metricLabel}>Share</Text>
        </Pressable>
        {canDelete && (
          <Pressable accessibilityLabel="Delete reel" onPress={onDelete} style={styles.metric}>
            <Ionicons name="trash-outline" size={24} color="#EF4444" />
            <Text style={[styles.metricLabel, { color: '#EF4444' }]}>Delete</Text>
          </Pressable>
        )}
      </View>

      {/* Bottom-left metadata matching Instagram Reels */}
      <View style={styles.bottomOverlay}>
        <View style={styles.authorRow}>
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.reelAvatar} contentFit="cover" />
          ) : (
            <View style={[styles.reelAvatar, { backgroundColor: '#262626', alignItems: 'center', justifyContent: 'center' }]}>
              <Ionicons name="person" size={14} color="#FFFFFF" />
            </View>
          )}
          <Text style={styles.authorText}>{item.authorHandle ?? item.authorDisplayName ?? 'zoomlefly'}</Text>
          <Pressable onPress={() => router.push('/subscriptions')} style={styles.adFreePill}>
            <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '700' }}>Ad-free</Text>
          </Pressable>
        </View>
        <Text numberOfLines={2} style={styles.titleText}>
          {item.title}
        </Text>
      </View>
    </Pressable>
  );
}

export default function ReelsTab() {
  const me = useAuthStore((s) => s.user);
  const [reels, setReels] = useState<ReelRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [isFocused, setIsFocused] = useState(true);
  const [listHeight, setListHeight] = useState(660);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ data: ReelRow[] }>('/reels');
      const activeOnly = res.data.filter((r) => Boolean(r.mediaUrl));
      setReels(activeOnly);
      if (activeOnly[0]) setActiveId(activeOnly[0].id);
    } catch {
      setReels([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const toggleLike = async (reel: ReelRow) => {
    const nextLiked = !reel.likedByMe;
    setReels((prev) =>
      prev.map((r) =>
        r.id === reel.id
          ? { ...r, likedByMe: nextLiked, likesCount: Math.max(0, r.likesCount + (nextLiked ? 1 : -1)) }
          : r,
      ),
    );
    try {
      await apiFetch(`/videos/${reel.id}/like`, { method: nextLiked ? 'POST' : 'DELETE' });
    } catch (err) {
      setReels((prev) => prev.map((r) => (r.id === reel.id ? reel : r)));
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to update like');
    }
  };

  const confirmDelete = (reel: ReelRow) => {
    Alert.alert('Delete Reel?', `Remove "${reel.title}" permanently?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void apiFetch(`/videos/${reel.id}`, { method: 'DELETE' })
            .then(() => setReels((prev) => prev.filter((r) => r.id !== reel.id)))
            .catch((err) => Alert.alert('Delete failed', err instanceof Error ? err.message : 'Error'));
        },
      },
    ]);
  };

  useEffect(() => {
    void load();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') setPaused(true);
    });
    return () => sub.remove();
  }, [load]);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<{ item: ReelRow }> }) => {
      const first = viewableItems[0]?.item;
      if (first?.id) setActiveId(first.id);
    },
  ).current;

  return (
    <SafeAreaView
      style={styles.root}
      edges={['top']}
      onLayout={(e) => {
        const h = Math.round(e.nativeEvent.layout.height);
        if (h > 200) setListHeight(h);
      }}
    >
      {isFocused && <StatusBar style="light" />}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#FFFFFF" size="large" />
        </View>
      ) : reels.length === 0 ? (
        <View style={styles.center}>
          <Text style={{ color: '#FFFFFF', fontSize: 14 }}>No reels available.</Text>
        </View>
      ) : (
        <FlatList
          data={reels}
          keyExtractor={(item) => item.id}
          pagingEnabled
          snapToInterval={listHeight}
          snapToAlignment="start"
          decelerationRate="fast"
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={3}
          removeClippedSubviews={Platform.OS === 'android'}
          showsVerticalScrollIndicator={false}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          onViewableItemsChanged={onViewableItemsChanged}
          renderItem={({ item }) => (
            <ReelItem
              item={item}
              height={listHeight}
              isActive={activeId === item.id}
              isFocused={isFocused}
              muted={muted}
              paused={paused}
              canDelete={Boolean(me && me.id === item.authorId)}
              onToggleMute={() => setMuted((v) => !v)}
              onTogglePause={() => setPaused((v) => !v)}
              onToggleLike={() => void toggleLike(item)}
              onDelete={() => confirmDelete(item)}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  page: { width: '100%', justifyContent: 'flex-end', overflow: 'hidden', backgroundColor: '#000000' },
  topBar: {
    position: 'absolute',
    top: 12,
    left: 14,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reelsHeading: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  circleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightStack: { position: 'absolute', right: 12, bottom: 122, gap: 16, alignItems: 'center' },
  metric: { alignItems: 'center', gap: 3 },
  metricLabel: { color: '#FFFFFF', fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  bottomOverlay: {
    paddingHorizontal: 14,
    paddingBottom: 26,
    paddingRight: 112,
    gap: 6,
  },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reelAvatar: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: '#FFFFFF' },
  authorText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  adFreePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.65)',
  },
  titleText: { color: '#F5F5F5', fontSize: 13, lineHeight: 17 },
});
