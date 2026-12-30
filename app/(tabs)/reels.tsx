import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../../src/hooks/useThemeTokens';
import { apiFetch, resolveMediaUrl } from '../../src/services/apiClient';

interface ReelRow {
  id: string;
  title: string;
  description: string | null;
  category: string;
  viewsCount: number;
  likesCount: number;
  authorHandle?: string;
  authorDisplayName?: string;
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
  onToggleMute,
  onTogglePause,
}: {
  item: ReelRow;
  height: number;
  isActive: boolean;
  isFocused: boolean;
  muted: boolean;
  paused: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
}) {
  const resolved = resolveMediaUrl(item.mediaUrl);
  const isVideo = Boolean(resolved && !resolved.endsWith('.png'));

  return (
    <View style={[styles.page, { height }]}>
      {isVideo && resolved && isActive && isFocused ? (
        <ActiveReelVideo uri={resolved} muted={muted} paused={paused} />
      ) : resolved && !isVideo ? (
        <Image source={{ uri: resolved }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center' }]}>
          <Ionicons name="videocam-outline" size={44} color="rgba(255,255,255,0.4)" />
        </View>
      )}

      {/* Top-right Pause & Mute controls matching Stitch M02 */}
      <View style={styles.topControls}>
        <Pressable accessibilityLabel="Pause or play" onPress={onTogglePause} style={styles.circleBtn}>
          <Ionicons name={paused ? 'play' : 'pause'} size={20} color="#FFFFFF" />
        </Pressable>
        <Pressable accessibilityLabel="Mute or unmute" onPress={onToggleMute} style={styles.circleBtn}>
          <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={20} color="#FFFFFF" />
        </Pressable>
      </View>

      {/* Right vertical action stack — positioned above Floating Dalle FAB */}
      <View style={styles.rightStack}>
        <View style={styles.metric}>
          <Ionicons name="heart-outline" size={28} color="#FFFFFF" />
          <Text style={styles.metricLabel}>{item.likesCount}</Text>
        </View>
        <View style={styles.metric}>
          <Ionicons name="eye-outline" size={26} color="#FFFFFF" />
          <Text style={styles.metricLabel}>{item.viewsCount}</Text>
        </View>
        <Pressable
          accessibilityLabel="Share reel"
          onPress={() => void Share.share({ message: `${item.title} — Zoomle Fly Reels` })}
          style={styles.metric}
        >
          <Ionicons name="share-social-outline" size={26} color="#FFFFFF" />
          <Text style={styles.metricLabel}>Share</Text>
        </Pressable>
      </View>

      {/* Bottom-left metadata + Ad-free options pill */}
      <View style={styles.bottomOverlay}>
        <Pressable onPress={() => router.push('/subscriptions')} style={styles.adFreePill}>
          <Ionicons name="shield-checkmark-outline" size={14} color="#FFFFFF" />
          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '600' }}>Ad-free options</Text>
        </Pressable>
        <Text style={styles.authorText}>
          {item.authorDisplayName ?? 'Zoomle Member'} · {item.category}
        </Text>
        <Text numberOfLines={2} style={styles.titleText}>
          {item.title}
        </Text>
      </View>
    </View>
  );
}

export default function ReelsTab() {
  const { tokens } = useThemeTokens();
  const [reels, setReels] = useState<ReelRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [isFocused, setIsFocused] = useState(true);
  const [listHeight, setListHeight] = useState(640);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ data: ReelRow[] }>('/reels');
      // Show reels that have playable media first so demo opens directly on H.264 video
      const sorted = [...res.data].sort((a, b) => Number(Boolean(b.mediaUrl)) - Number(Boolean(a.mediaUrl)));
      setReels(sorted);
      if (sorted[0]) setActiveId(sorted[0].id);
    } catch {
      setReels([]);
    } finally {
      setLoading(false);
    }
  }, []);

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
      style={[styles.root, { backgroundColor: '#0F1419' }]}
      edges={['top']}
      onLayout={(e) => {
        const h = Math.round(e.nativeEvent.layout.height);
        if (h > 200) setListHeight(h);
      }}
    >
      {isFocused && <StatusBar style="light" />}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.primary} size="large" />
        </View>
      ) : reels.length === 0 ? (
        <View style={styles.center}>
          <Text style={{ color: '#FFFFFF', fontSize: 15 }}>No reels available. Sign in and pull to refresh.</Text>
        </View>
      ) : (
        <FlatList
          data={reels}
          keyExtractor={(item) => item.id}
          pagingEnabled
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={3}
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
              onToggleMute={() => setMuted((v) => !v)}
              onTogglePause={() => setPaused((v) => !v)}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  page: { width: '100%', justifyContent: 'flex-end', overflow: 'hidden' },
  topControls: { position: 'absolute', top: 18, right: 16, flexDirection: 'row', gap: 10 },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(15,20,25,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightStack: { position: 'absolute', right: 16, bottom: 132, gap: 18, alignItems: 'center' },
  metric: { alignItems: 'center', gap: 4 },
  metricLabel: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  bottomOverlay: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    paddingRight: 138,
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.38)',
    paddingTop: 12,
  },
  adFreePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(15,20,25,0.65)',
  },
  authorText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  titleText: { color: '#F1F5F9', fontSize: 13, lineHeight: 18 },
});
