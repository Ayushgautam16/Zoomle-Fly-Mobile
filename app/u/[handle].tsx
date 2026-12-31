import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../../src/hooks/useThemeTokens';
import { apiFetch } from '../../src/services/apiClient';

interface MemberProfile {
  userId: string;
  handle: string;
  displayName: string;
  isPrivate: boolean;
  isSelf: boolean;
  isMuted: boolean;
  bio: string | null;
  followersCount: number;
  followingCount: number;
  postsCount: number;
}

/**
 * P02 — Other Member Profile & States (Follow, Mute, Block, Report).
 */
export default function MemberProfileScreen() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const { tokens } = useThemeTokens();
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!handle) return;
    try {
      const res = await apiFetch<{ data: MemberProfile }>(`/users/${encodeURIComponent(handle)}`);
      setProfile(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load profile');
    } finally {
      setLoading(false);
    }
  }, [handle]);

  useEffect(() => {
    void load();
  }, [load]);

  const follow = async () => {
    if (!profile) return;
    await apiFetch(`/social/follow/${profile.userId}`, { method: 'POST' });
    Alert.alert('Updated', profile.isPrivate ? 'Follow request sent.' : `Following @${profile.handle}.`);
  };

  const toggleMute = async () => {
    if (!profile) return;
    await apiFetch(`/users/${profile.userId}/mute`, { method: profile.isMuted ? 'DELETE' : 'POST' });
    setProfile({ ...profile, isMuted: !profile.isMuted });
  };

  const block = async () => {
    if (!profile) return;
    await apiFetch(`/users/${profile.userId}/block`, { method: 'POST' });
    Alert.alert('Blocked', `@${profile.handle} has been blocked.`);
    router.back();
  };

  const report = async () => {
    if (!profile) return;
    await apiFetch('/reports', {
      method: 'POST',
      body: JSON.stringify({ targetType: 'user', targetId: profile.userId, reason: 'spam' }),
    });
    Alert.alert('Reported', 'Submitted to Super Admin moderation.');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { borderBottomColor: tokens.divider }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={tokens.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>@{handle}</Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={tokens.primary} />
        </View>
      ) : error || !profile ? (
        <View style={styles.center}>
          <Text style={{ color: tokens.danger }}>{error ?? 'Profile unavailable'}</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body}>
          <Text style={[styles.name, { color: tokens.textPrimary }]}>{profile.displayName}</Text>
          <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>@{profile.handle}</Text>
          <View style={styles.stats}>
            <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>
              <Text style={{ fontWeight: '800' }}>{profile.postsCount}</Text> posts
            </Text>
            <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>
              <Text style={{ fontWeight: '800' }}>{profile.followersCount}</Text> followers
            </Text>
            <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>
              <Text style={{ fontWeight: '800' }}>{profile.followingCount}</Text> following
            </Text>
          </View>
          {profile.isPrivate && !profile.isSelf ? (
            <Text style={{ color: tokens.textSecondary, fontSize: 13, marginTop: 10 }}>
              This account is private.
            </Text>
          ) : (
            profile.bio && (
              <Text style={{ color: tokens.textPrimary, fontSize: 14, marginTop: 8 }}>{profile.bio}</Text>
            )
          )}

          {!profile.isSelf && (
            <View style={styles.actions}>
              <Pressable onPress={() => void follow()} style={[styles.btnPrimary, { backgroundColor: tokens.primary }]}>
                <Text style={{ color: tokens.onPrimary, fontWeight: '700', fontSize: 13 }}>
                  {profile.isPrivate ? 'Request Follow' : 'Follow'}
                </Text>
              </Pressable>
              <Pressable onPress={() => void toggleMute()} style={[styles.btnSec, { borderColor: tokens.divider }]}>
                <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 13 }}>
                  {profile.isMuted ? 'Unmute' : 'Mute'}
                </Text>
              </Pressable>
              <Pressable onPress={() => void block()} style={[styles.btnSec, { borderColor: tokens.danger }]}>
                <Text style={{ color: tokens.danger, fontWeight: '600', fontSize: 13 }}>Block</Text>
              </Pressable>
              <Pressable onPress={() => void report()} style={[styles.btnSec, { borderColor: tokens.divider }]}>
                <Text style={{ color: tokens.textSecondary, fontWeight: '600', fontSize: 13 }}>Report</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 16, gap: 6 },
  name: { fontSize: 20, fontWeight: '800' },
  stats: { flexDirection: 'row', gap: 16, marginTop: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  btnPrimary: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8 },
  btnSec: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, borderWidth: 1 },
});
