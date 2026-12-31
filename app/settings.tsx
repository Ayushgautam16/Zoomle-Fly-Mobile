import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import { clearAuthTokens } from '../src/security/secureStorage';
import { apiFetch } from '../src/services/apiClient';
import { useAuthStore } from '../src/store/useAuthStore';

interface RestrictedUser {
  userId: string;
  handle: string;
  displayName: string;
}

/**
 * ST01 — Privacy, Safety, Blocked/Muted Lists & Account Deletion (30-day grace).
 */
export default function SettingsScreen() {
  const { tokens } = useThemeTokens();
  const setUser = useAuthStore((s) => s.setUser);
  const [blocks, setBlocks] = useState<RestrictedUser[]>([]);
  const [mutes, setMutes] = useState<RestrictedUser[]>([]);
  const [deletePw, setDeletePw] = useState('');
  const [showDelete, setShowDelete] = useState(false);

  const load = async () => {
    try {
      const [b, m] = await Promise.all([
        apiFetch<{ data: RestrictedUser[] }>('/users/me/blocks'),
        apiFetch<{ data: RestrictedUser[] }>('/users/me/mutes'),
      ]);
      setBlocks(b.data);
      setMutes(m.data);
    } catch {
      // Non-fatal
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const unblock = async (id: string) => {
    await apiFetch(`/users/${id}/block`, { method: 'DELETE' });
    setBlocks((p) => p.filter((x) => x.userId !== id));
  };

  const unmute = async (id: string) => {
    await apiFetch(`/users/${id}/mute`, { method: 'DELETE' });
    setMutes((p) => p.filter((x) => x.userId !== id));
  };

  const requestDeletion = async () => {
    if (!deletePw.trim()) return;
    try {
      await apiFetch('/users/me', {
        method: 'DELETE',
        body: JSON.stringify({ password: deletePw }),
      });
      await clearAuthTokens();
      setUser(null);
      Alert.alert('Account Scheduled', 'Account scheduled for deletion (30-day grace period).');
      router.replace('/(auth)/login');
    } catch (err) {
      Alert.alert('Failed', err instanceof Error ? err.message : 'Unable to delete account');
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { borderBottomColor: tokens.divider }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={tokens.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Privacy &amp; Safety</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, { borderColor: tokens.divider, backgroundColor: tokens.elevated }]}>
          <Text style={[styles.section, { color: tokens.textPrimary }]}>
            Blocked Accounts ({blocks.length})
          </Text>
          {blocks.length === 0 ? (
            <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>No blocked users.</Text>
          ) : (
            blocks.map((u) => (
              <View key={u.userId} style={styles.itemRow}>
                <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>@{u.handle}</Text>
                <Pressable onPress={() => void unblock(u.userId)}>
                  <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 12 }}>Unblock</Text>
                </Pressable>
              </View>
            ))
          )}
        </View>

        <View style={[styles.card, { borderColor: tokens.divider, backgroundColor: tokens.elevated }]}>
          <Text style={[styles.section, { color: tokens.textPrimary }]}>
            Muted Accounts ({mutes.length})
          </Text>
          {mutes.length === 0 ? (
            <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>No muted users.</Text>
          ) : (
            mutes.map((u) => (
              <View key={u.userId} style={styles.itemRow}>
                <Text style={{ color: tokens.textPrimary, fontSize: 13 }}>@{u.handle}</Text>
                <Pressable onPress={() => void unmute(u.userId)}>
                  <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 12 }}>Unmute</Text>
                </Pressable>
              </View>
            ))
          )}
        </View>

        <View style={[styles.card, { borderColor: tokens.divider, backgroundColor: tokens.elevated }]}>
          <Text style={[styles.section, { color: tokens.danger }]}>Account Deletion</Text>
          <Text style={{ color: tokens.textSecondary, fontSize: 12, marginBottom: 10 }}>
            Requests enter a 30-day recovery grace period before permanent removal.
          </Text>
          {!showDelete ? (
            <Pressable
              onPress={() => setShowDelete(true)}
              style={[styles.dangerBtn, { borderColor: tokens.danger }]}
            >
              <Text style={{ color: tokens.danger, fontWeight: '700', fontSize: 13 }}>
                Request Account Deletion
              </Text>
            </Pressable>
          ) : (
            <View style={{ gap: 8 }}>
              <TextInput
                secureTextEntry
                value={deletePw}
                onChangeText={setDeletePw}
                placeholder="Confirm account password"
                placeholderTextColor={tokens.textSecondary}
                style={[styles.input, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]}
              />
              <Pressable
                onPress={() => void requestDeletion()}
                style={[styles.dangerSolid, { backgroundColor: tokens.danger }]}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
                  Confirm Deletion Request
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>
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
  content: { padding: 14, gap: 12 },
  card: { padding: 14, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, gap: 8 },
  section: { fontSize: 14, fontWeight: '700' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  dangerBtn: { height: 40, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dangerSolid: { height: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  input: { height: 40, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, fontSize: 14 },
});
