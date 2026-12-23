import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DARK_THEME, LIGHT_THEME } from '../../src/config/theme';
import { apiFetch } from '../../src/services/apiClient';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

interface ReelRow { id: string; title: string; category: string; viewsCount: number; }

export default function ReelsTab() {
  const systemScheme = useColorScheme();
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const tokens =
    themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark') ? DARK_THEME : LIGHT_THEME;
  const [reels, setReels] = useState<ReelRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiFetch<{ data: ReelRow[] }>('/reels')
      .then((res) => setReels(res.data))
      .catch(() => setReels([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <Text style={[styles.heading, { color: tokens.textPrimary }]}>Reels (AdMob test-only disabled)</Text>
      {loading ? (
        <ActivityIndicator color={tokens.primary} />
      ) : (
        <FlatList
          data={reels}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={<Text style={{ color: tokens.textSecondary, padding: 16 }}>No reels uploaded yet.</Text>}
          renderItem={({ item }) => (
            <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
              <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 16 }}>{item.title}</Text>
              <Text style={{ color: tokens.textSecondary, fontSize: 12, marginTop: 4 }}>{item.category} · {item.viewsCount} views</Text>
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
  card: { marginHorizontal: 16, marginBottom: 10, padding: 18, borderRadius: 8, borderWidth: 1 },
});
