import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DARK_THEME, LIGHT_THEME } from '../../src/config/theme';
import { apiFetch } from '../../src/services/apiClient';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

interface CommunityRow { id: string; name: string; visibility: string; membersCount: number; }

export default function CommunitiesTab() {
  const systemScheme = useColorScheme();
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const tokens =
    themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark') ? DARK_THEME : LIGHT_THEME;
  const [items, setItems] = useState<CommunityRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiFetch<{ data: CommunityRow[] }>('/communities')
      .then((res) => setItems(res.data))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  const join = async (id: string) => {
    await apiFetch(`/communities/${id}/join`, { method: 'POST' });
    setItems((prev) => prev.map((c) => (c.id === id ? { ...c, membersCount: c.membersCount + 1 } : c)));
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <Text style={[styles.heading, { color: tokens.textPrimary }]}>Communities</Text>
      {loading ? (
        <ActivityIndicator color={tokens.primary} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={<Text style={{ color: tokens.textSecondary, padding: 16 }}>Sign in or check back for communities.</Text>}
          renderItem={({ item }) => (
            <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 15 }}>{item.name}</Text>
                <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>{item.visibility} · {item.membersCount} members</Text>
              </View>
              <Pressable onPress={() => void join(item.id)} style={[styles.btn, { backgroundColor: tokens.primary }]}>
                <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 13 }}>Join</Text>
              </Pressable>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  heading: { fontSize: 20, fontWeight: '700', padding: 16 },
  card: { marginHorizontal: 16, marginBottom: 10, padding: 14, borderRadius: 8, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  btn: { minHeight: 36, paddingHorizontal: 14, borderRadius: 8, justifyContent: 'center' },
});
