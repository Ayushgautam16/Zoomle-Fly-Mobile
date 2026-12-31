import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../../src/hooks/useThemeTokens';
import { apiFetch, resolveMediaUrl } from '../../src/services/apiClient';

interface ChannelVideo {
  id: string;
  kind: 'reel' | 'long';
  title: string;
  description: string | null;
  category: string;
  durationSeconds: number;
  viewsCount: number;
  mediaUrl: string | null;
}

interface ChannelDetail {
  id: string;
  handle: string;
  name: string;
  description: string | null;
  videos: ChannelVideo[];
}

function ModalVideoPlayer({ video }: { video: ChannelVideo }) {
  const uri = resolveMediaUrl(video.mediaUrl);
  const player = useVideoPlayer(uri ?? '', (p) => {
    p.play();
  });

  useEffect(() => {
    return () => {
      const progressSeconds = Math.max(0, Math.floor(player.currentTime || 0));
      if (progressSeconds > 0) {
        void apiFetch(`/videos/${video.id}/progress`, {
          method: 'POST',
          body: JSON.stringify({ progressSeconds }),
        }).catch(() => undefined);
      }
    };
  }, [player, video.id]);

  if (!uri) {
    return (
      <View style={styles.playerEmpty}>
        <Ionicons name="videocam-off-outline" size={34} color="rgba(255,255,255,0.5)" />
        <Text style={{ color: '#FFFFFF', fontSize: 13 }}>No playable stream attached.</Text>
      </View>
    );
  }
  return <VideoView player={player} style={styles.player} contentFit="contain" nativeControls />;
}

export default function ChannelDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tokens } = useThemeTokens();
  const [channel, setChannel] = useState<ChannelDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState<ChannelVideo | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ data: ChannelDetail }>(`/channels/${id}`);
      setChannel(res.data);
    } catch {
      setChannel(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
        <Pressable accessibilityLabel="Back" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={tokens.textPrimary} />
        </Pressable>
        <Text numberOfLines={1} style={[styles.title, { color: tokens.textPrimary }]}>
          {channel?.name ?? 'Channel'}
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator color={tokens.primary} style={{ marginTop: 28 }} />
      ) : !channel ? (
        <View style={styles.center}>
          <Text style={{ color: tokens.textSecondary }}>Channel not found.</Text>
        </View>
      ) : (
        <FlatList
          data={channel.videos}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 10 }}
          ListHeaderComponent={
            <View style={[styles.heroCard, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
              <View style={[styles.avatar, { backgroundColor: tokens.elevated, borderColor: tokens.divider }]}>
                <Text style={{ color: tokens.textPrimary, fontWeight: '800', fontSize: 22 }}>
                  {channel.name[0]?.toUpperCase() ?? 'Z'}
                </Text>
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ color: tokens.textPrimary, fontSize: 18, fontWeight: '800' }}>{channel.name}</Text>
                <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>
                  @{channel.handle} · {channel.videos.length} published {channel.videos.length === 1 ? 'video' : 'videos'}
                </Text>
                {channel.description ? (
                  <Text style={{ color: tokens.textPrimary, fontSize: 13, marginTop: 4, lineHeight: 18 }}>
                    {channel.description}
                  </Text>
                ) : null}
              </View>
            </View>
          }
          ListEmptyComponent={
            <Text style={{ color: tokens.textSecondary, textAlign: 'center', marginTop: 20 }}>
              No published videos on this channel yet.
            </Text>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => setPlaying(item)}
              style={[styles.videoCard, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}
            >
              <View style={[styles.playIcon, { backgroundColor: tokens.elevated }]}>
                <Ionicons name="play" size={18} color={tokens.textPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 14 }}>{item.title}</Text>
                <Text style={{ color: tokens.textSecondary, fontSize: 12, marginTop: 3 }}>
                  {item.kind === 'reel' ? 'Reel' : `${Math.max(1, Math.round(item.durationSeconds / 60))} min`} · {item.viewsCount} views · {item.category}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}

      <Modal visible={Boolean(playing)} animationType="slide" onRequestClose={() => setPlaying(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#000000' }}>
          <View style={styles.modalHeader}>
            <Text numberOfLines={1} style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 15, flex: 1 }}>
              {playing?.title}
            </Text>
            <Pressable onPress={() => setPlaying(null)} style={styles.iconBtn}>
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </Pressable>
          </View>
          {playing && <ModalVideoPlayer video={playing} />}
          {playing?.description ? (
            <Text style={{ color: '#E5E5E5', fontSize: 13, lineHeight: 19, padding: 14 }}>{playing.description}</Text>
          ) : null}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 0.75, gap: 6 },
  iconBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  heroCard: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 12, borderWidth: 0.75, marginBottom: 6, alignItems: 'center' },
  avatar: { width: 54, height: 54, borderRadius: 27, borderWidth: 0.75, alignItems: 'center', justifyContent: 'center' },
  videoCard: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 10, borderWidth: 0.75, alignItems: 'center' },
  playIcon: { width: 42, height: 42, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  player: { width: '100%', height: 280, backgroundColor: '#000000' },
  playerEmpty: { height: 240, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
