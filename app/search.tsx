import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import { apiFetch } from '../src/services/apiClient';

interface UserRow {
  userId: string;
  handle: string;
  displayName: string;
  followersCount: number;
  isFollowing?: boolean;
}

export default function SearchScreen() {
  const { tokens } = useThemeTokens();
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadSuggested = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data: UserRow[] }>('/social/suggested');
      setUsers(res.data);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSuggested();
  }, []);

  const search = async () => {
    if (!query.trim()) {
      void loadSuggested();
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ data: UserRow[] }>(`/social/search?q=${encodeURIComponent(query.trim())}`);
      setUsers(res.data);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  const toggleFollow = async (u: UserRow) => {
    try {
      await apiFetch(`/social/follow/${u.userId}`, { method: u.isFollowing ? 'DELETE' : 'POST' });
      setUsers((prev) =>
        prev.map((row) => (row.userId === u.userId ? { ...row, isFollowing: !row.isFollowing } : row)),
      );
    } catch (err) {
      Alert.alert('Follow failed', err instanceof Error ? err.message : 'Unable to update follow');
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={tokens.textPrimary} />
        </Pressable>
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => void search()}
          placeholder="Search people by name or @handle…"
          placeholderTextColor={tokens.textSecondary}
          style={[styles.input, { backgroundColor: tokens.canvas, color: tokens.textPrimary, borderColor: tokens.divider }]}
        />
        <Pressable onPress={() => void search()} style={[styles.searchBtn, { backgroundColor: tokens.primary }]}>
          <Ionicons name="search" size={18} color={tokens.onPrimary} />
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator color={tokens.primary} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.userId}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          ListEmptyComponent={<Text style={{ color: tokens.textSecondary }}>No matching accounts found.</Text>}
          renderItem={({ item }) => (
            <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
              <Pressable style={{ flex: 1 }} onPress={() => router.push(`/u/${encodeURIComponent(item.handle)}`)}>
                <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 15 }}>{item.displayName}</Text>
                <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>
                  @{item.handle} · {item.followersCount} {item.followersCount === 1 ? 'follower' : 'followers'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => void toggleFollow(item)}
                style={[
                  styles.followBtn,
                  {
                    backgroundColor: item.isFollowing ? tokens.canvas : tokens.primary,
                    borderColor: tokens.primary,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text style={{ color: item.isFollowing ? tokens.primary : tokens.onPrimary, fontWeight: '700', fontSize: 12 }}>
                  {item.isFollowing ? 'Following' : 'Follow'}
                </Text>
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
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8, gap: 6, borderBottomWidth: 0.75 },
  iconBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 40, borderRadius: 20, borderWidth: 0.75, paddingHorizontal: 14, fontSize: 14 },
  searchBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 0.75, gap: 10 },
  followBtn: { minHeight: 34, paddingHorizontal: 14, borderRadius: 8, justifyContent: 'center' },
});
