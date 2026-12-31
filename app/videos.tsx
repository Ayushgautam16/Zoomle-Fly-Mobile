import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import { apiFetch, resolveMediaUrl } from '../src/services/apiClient';

interface VideoRow {
  id: string;
  title: string;
  description?: string | null;
  category: string;
  durationSeconds: number;
  viewsCount: number;
  mediaUrl: string | null;
  channel?: { id: string; name: string; handle: string };
}
interface ChannelRow { id: string; name: string; handle: string; _count?: { videos: number }; }
interface HistoryRow { videoId: string; progressSeconds: number; updatedAt: string; video: VideoRow; }

function VideoModalPlayer({ video, initialSeconds = 0 }: { video: VideoRow; initialSeconds?: number }) {
  const uri = resolveMediaUrl(video.mediaUrl);
  const player = useVideoPlayer(uri ?? '', (p) => {
    if (initialSeconds > 0) p.currentTime = initialSeconds;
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

export default function VideosScreen() {
  const { tokens } = useThemeTokens();
  const [tab, setTab] = useState<'browse' | 'history'>('browse');
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [channels, setChannels] = useState<ChannelRow[]>([]);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [histLoading, setHistLoading] = useState(false);
  const [playing, setPlaying] = useState<{ video: VideoRow; startSec: number } | null>(null);

  useEffect(() => {
    void Promise.all([
      apiFetch<{ data: VideoRow[] }>('/videos?kind=long').then((r) => setVideos(r.data)),
      apiFetch<{ data: ChannelRow[] }>('/channels').then((r) => setChannels(r.data)),
    ])
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const loadHistory = async () => {
    setHistLoading(true);
    try {
      const r = await apiFetch<{ data: HistoryRow[] }>('/videos/history/me');
      setHistory(r.data);
    } catch {
      setHistory([]);
    } finally {
      setHistLoading(false);
    }
  };

  const switchTab = (next: 'browse' | 'history') => {
    setTab(next);
    if (next === 'history') void loadHistory();
  };

  const confirmClearHistory = () => {
    Alert.alert('Clear watch history?', 'This removes your saved playback progress.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All',
        style: 'destructive',
        onPress: () => {
          void apiFetch('/videos/history/me', { method: 'DELETE' })
            .then(() => {
              setHistory([]);
              Alert.alert('Cleared', 'Your watch history has been cleared.');
            })
            .catch(() => Alert.alert('Error', 'Unable to clear watch history.'));
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
        <Pressable accessibilityLabel="Back" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={tokens.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Videos & Channels</Text>
      </View>

      <View style={[styles.tabBar, { borderBottomColor: tokens.divider }]}>
        {(['browse', 'history'] as const).map((k) => (
          <Pressable
            key={k}
            onPress={() => switchTab(k)}
            style={[styles.tabBtn, tab === k && { borderBottomWidth: 2, borderBottomColor: tokens.primary }]}
          >
            <Text style={{ color: tab === k ? tokens.textPrimary : tokens.textSecondary, fontWeight: '700', fontSize: 13 }}>
              {k === 'browse' ? 'Browse' : 'Watch History'}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'history' ? (
        histLoading ? (
          <ActivityIndicator color={tokens.primary} style={{ marginTop: 24 }} />
        ) : (
          <FlatList
            data={history}
            keyExtractor={(item) => item.videoId}
            contentContainerStyle={{ padding: 14, gap: 10 }}
            ListHeaderComponent={
              history.length > 0 ? (
                <Pressable onPress={confirmClearHistory} style={[styles.clearBtn, { borderColor: tokens.danger }]}>
                  <Ionicons name="trash-outline" size={16} color={tokens.danger} />
                  <Text style={{ color: tokens.danger, fontWeight: '700', fontSize: 13 }}>Clear Watch History</Text>
                </Pressable>
              ) : undefined
            }
            ListEmptyComponent={<Text style={{ color: tokens.textSecondary, textAlign: 'center', marginTop: 24 }}>No recently watched videos.</Text>}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => setPlaying({ video: item.video, startSec: item.progressSeconds })}
                style={[styles.card, styles.row, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}
              >
                <View style={[styles.playIcon, { backgroundColor: tokens.elevated }]}>
                  <Ionicons name="play" size={18} color={tokens.textPrimary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 14 }}>{item.video.title}</Text>
                  <Text style={{ color: tokens.textSecondary, fontSize: 12, marginTop: 2 }}>
                    Resume at {Math.floor(item.progressSeconds / 60)}:{String(item.progressSeconds % 60).padStart(2, '0')} · {item.video.category}
                  </Text>
                </View>
              </Pressable>
            )}
          />
        )
      ) : loading ? (
        <ActivityIndicator color={tokens.primary} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={videos}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 10 }}
          ListHeaderComponent={
            <View style={{ marginBottom: 10, gap: 8 }}>
              <Text style={{ color: tokens.textSecondary, fontSize: 13, fontWeight: '600' }}>
                Channels ({channels.length})
              </Text>
              {channels.slice(0, 10).map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => router.push(`/channels/${c.id}`)}
                  style={[styles.card, styles.row, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: tokens.textPrimary, fontWeight: '700' }}>{c.name}</Text>
                    <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>
                      @{c.handle} · {c._count?.videos ?? 0} {(c._count?.videos ?? 0) === 1 ? 'video' : 'videos'}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={tokens.textSecondary} />
                </Pressable>
              ))}
              <Text style={{ color: tokens.textSecondary, fontSize: 13, fontWeight: '600', marginTop: 6 }}>
                Long Videos ({videos.length})
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => setPlaying({ video: item, startSec: 0 })}
              style={[styles.card, styles.row, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}
            >
              <View style={[styles.playIcon, { backgroundColor: tokens.elevated }]}>
                <Ionicons name="play" size={18} color={tokens.textPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 15 }}>{item.title}</Text>
                <Text style={{ color: tokens.textSecondary, fontSize: 12, marginTop: 4 }}>
                  {item.channel?.name ?? 'Zoomlefly'} · {Math.max(1, Math.round(item.durationSeconds / 60))} min · {item.viewsCount} views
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
              {playing?.video.title}
            </Text>
            <Pressable onPress={() => setPlaying(null)} style={styles.iconBtn}>
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </Pressable>
          </View>
          {playing && <VideoModalPlayer video={playing.video} initialSeconds={playing.startSec} />}
          {playing?.video.description ? (
            <Text style={{ color: '#E5E5E5', fontSize: 13, lineHeight: 19, padding: 14 }}>{playing.video.description}</Text>
          ) : null}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 0.75, gap: 6 },
  iconBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  tabBar: { flexDirection: 'row', borderBottomWidth: 0.75 },
  tabBtn: { flex: 1, paddingVertical: 11, alignItems: 'center' },
  clearBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 10, borderRadius: 10, borderWidth: 1, marginBottom: 4 },
  card: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, borderWidth: 0.75 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  playIcon: { width: 42, height: 42, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  player: { width: '100%', height: 280, backgroundColor: '#000000' },
  playerEmpty: { height: 240, alignItems: 'center', justifyContent: 'center', gap: 8 },
});
