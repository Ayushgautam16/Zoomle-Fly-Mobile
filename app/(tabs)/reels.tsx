import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Dimensions,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewToken,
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

const SCREEN_H = Dimensions.get('window').height - 72;

function ReelItem({
  item,
  isActive,
  muted,
  paused,
  onToggleMute,
  onTogglePause,
}: {
  item: ReelRow;
  isActive: boolean;
  muted: boolean;
  paused: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
}) {
  const resolved = resolveMediaUrl(item.mediaUrl);
  const isVideo = Boolean(resolved && !resolved.endsWith('.png'));

  const player = useVideoPlayer(isVideo ? resolved : null, (p) => {
    p.loop = true;
    p.muted = muted;
  });

  useEffect(() => {
    if (!isVideo) return;
    player.muted = muted;
    if (isActive && !paused) {
      player.play();
    } else {
      player.pause();
    }
  }, [isActive, isVideo, muted, paused, player]);

  return (
    <View style={[styles.page, { height: SCREEN_H }]}>
      {isVideo ? (
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          nativeControls={false}
        />
      ) : resolved ? (
        <Image source={{ uri: resolved }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#172554' }]} />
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

      {/* Right vertical action stack */}
      <View style={styles.rightStack}>
        <View style={styles.metric}>
          <Ionicons name="heart-outline" size={28} color="#FFFFFF" />
          <Text style={styles.metricLabel}>{item.likesCount}</Text>
        </View>
        <View style={styles.metric}>
          <Ionicons name="chatbubble-outline" size={26} color="#FFFFFF" />
          <Text style={styles.metricLabel}>18</Text>
        </View>
        <View style={styles.metric}>
          <Ionicons name="repeat-outline" size={26} color="#FFFFFF" />
          <Text style={styles.metricLabel}>Share</Text>
        </View>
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

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ data: ReelRow[] }>('/reels');
      setReels(res.data);
      if (res.data[0]) setActiveId(res.data[0].id);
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
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      const first = viewableItems[0]?.item as ReelRow | undefined;
      if (first?.id) setActiveId(first.id);
    },
  ).current;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: '#0F1419' }]} edges={['top']}>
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
          showsVerticalScrollIndicator={false}
          viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
          onViewableItemsChanged={onViewableItemsChanged}
          renderItem={({ item }) => (
            <ReelItem
              item={item}
              isActive={activeId === item.id}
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
  rightStack: { position: 'absolute', right: 14, bottom: 96, gap: 18, alignItems: 'center' },
  metric: { alignItems: 'center', gap: 4 },
  metricLabel: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  bottomOverlay: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    paddingRight: 76,
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.28)',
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
