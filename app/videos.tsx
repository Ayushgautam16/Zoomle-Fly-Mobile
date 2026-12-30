import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import { apiFetch } from '../src/services/apiClient';

interface VideoRow { id: string; title: string; category: string; durationSeconds: number; viewsCount: number; channel?: { name: string }; }
interface ChannelRow { id: string; name: string; handle: string; _count?: { videos: number }; }

export default function VideosScreen() {
  const { tokens } = useThemeTokens();
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [channels, setChannels] = useState<ChannelRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void Promise.all([
      apiFetch<{ data: VideoRow[] }>('/videos?kind=long').then((r) => setVideos(r.data)),
      apiFetch<{ data: ChannelRow[] }>('/channels').then((r) => setChannels(r.data)),
    ])
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={tokens.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Videos & Channels</Text>
      </View>
      {loading ? (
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
              {channels.slice(0, 6).map((c) => (
                <View key={c.id} style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
                  <Text style={{ color: tokens.textPrimary, fontWeight: '700' }}>{c.name}</Text>
                  <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>
                    @{c.handle} · {c._count?.videos ?? 0} videos
                  </Text>
                </View>
              ))}
              <Text style={{ color: tokens.textSecondary, fontSize: 13, fontWeight: '600', marginTop: 6 }}>
                Long Videos ({videos.length})
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => Alert.alert(item.title, `Channel: ${item.channel?.name ?? 'Zoomle'} · ${item.viewsCount} views`)}
              style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}
            >
              <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 15 }}>{item.title}</Text>
              <Text style={{ color: tokens.textSecondary, fontSize: 12, marginTop: 4 }}>
                {item.channel?.name ?? 'Zoomle'} · {Math.round(item.durationSeconds / 60)} min · {item.viewsCount} views
              </Text>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 0.75, gap: 6 },
  iconBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  card: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, borderWidth: 0.75 },
});
