import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import { apiFetch } from '../src/services/apiClient';
import { useAuthStore } from '../src/store/useAuthStore';

interface SocialUser {
  userId: string;
  handle: string;
  displayName: string;
}

/**
 * P03 — Followers, Following & Private Account Follow Requests.
 * Real backend API: /social/:userId/followers, /following, /follow-requests (+ accept/reject).
 */
export default function FollowersScreen() {
  const { tokens } = useThemeTokens();
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<'followers' | 'following' | 'requests'>('followers');
  const [items, setItems] = useState<SocialUser[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const path =
        tab === 'requests'
          ? '/social/follow-requests'
          : `/social/${user.id}/${tab}`;
      const res = await apiFetch<{ data: SocialUser[] }>(path);
      setItems(res.data);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [tab, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const actRequest = async (userId: string, action: 'accept' | 'reject') => {
    await apiFetch(`/social/follow-requests/${userId}/${action}`, { method: 'POST' });
    setItems((prev) => prev.filter((x) => x.userId !== userId));
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { borderBottomColor: tokens.divider }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={tokens.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Connections</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={[styles.tabs, { borderBottomColor: tokens.divider }]}>
        {(['followers', 'following', 'requests'] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            style={[
              styles.tab,
              tab === t && { borderBottomWidth: 2, borderBottomColor: tokens.primary },
            ]}
          >
            <Text
              style={{
                color: tab === t ? tokens.textPrimary : tokens.textSecondary,
                fontWeight: tab === t ? '700' : '500',
                fontSize: 13,
                textTransform: 'capitalize',
              }}
            >
              {t}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.primary} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.userId}
          renderItem={({ item }) => (
            <View style={[styles.row, { borderBottomColor: tokens.divider }]}>
              <Pressable onPress={() => router.push(`/u/${item.handle}`)} style={{ flex: 1 }}>
                <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 14 }}>
                  {item.displayName}
                </Text>
                <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>@{item.handle}</Text>
              </Pressable>
              {tab === 'requests' && (
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Pressable
                    onPress={() => void actRequest(item.userId, 'accept')}
                    style={[styles.btn, { backgroundColor: tokens.primary }]}
                  >
                    <Text style={{ color: tokens.onPrimary, fontSize: 12, fontWeight: '700' }}>
                      Accept
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void actRequest(item.userId, 'reject')}
                    style={[styles.btn, { borderWidth: 1, borderColor: tokens.divider }]}
                  >
                    <Text style={{ color: tokens.textPrimary, fontSize: 12, fontWeight: '600' }}>
                      Ignore
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}
          ListEmptyComponent={
            <Text style={{ textAlign: 'center', padding: 24, color: tokens.textSecondary, fontSize: 13 }}>
              No {tab} yet.
            </Text>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    height: 48,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 16, fontWeight: '700' },
  tabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, height: 42, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  btn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
});
