import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import { apiFetch } from '../src/services/apiClient';

interface NotifRow {
  id: string;
  type: string;
  entityType: string;
  readAt: string | null;
  createdAt: string;
  actor?: { profile?: { handle?: string; displayName?: string } };
}

export default function NotificationsScreen() {
  const { tokens } = useThemeTokens();
  const [items, setItems] = useState<NotifRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data: NotifRow[] }>('/notifications');
      setItems(res.data);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const markAll = async () => {
    await apiFetch('/notifications/read-all', { method: 'POST' }).catch(() => undefined);
    setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })));
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={tokens.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Notifications</Text>
        <Pressable onPress={() => void markAll()} style={{ paddingHorizontal: 10 }}>
          <Text style={{ color: tokens.primary, fontWeight: '600', fontSize: 13 }}>Mark all</Text>
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator color={tokens.primary} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 8 }}
          ListEmptyComponent={<Text style={{ color: tokens.textSecondary }}>No notifications yet.</Text>}
          renderItem={({ item }) => (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: item.readAt ? tokens.surface : tokens.selectedSurface,
                  borderColor: tokens.divider,
                },
              ]}
            >
              <Ionicons
                name={item.type === 'like' ? 'heart' : item.type === 'follow' ? 'person-add' : 'chatbubble'}
                size={20}
                color={tokens.primary}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ color: tokens.textPrimary, fontSize: 14 }}>
                  <Text style={{ fontWeight: '700' }}>
                    {item.actor?.profile?.displayName ?? item.actor?.profile?.handle ?? 'Member'}
                  </Text>{' '}
                  {item.type === 'like'
                    ? 'liked your post'
                    : item.type === 'follow'
                      ? 'followed you'
                      : 'commented on your post'}
                </Text>
                <Text style={{ color: tokens.textSecondary, fontSize: 11, marginTop: 2 }}>
                  {new Date(item.createdAt).toLocaleString()}
                </Text>
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', padding: 10, borderBottomWidth: 1, gap: 8 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 18, fontWeight: '700' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 10, borderWidth: 1 },
});
