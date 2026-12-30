import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import { apiFetch } from '../src/services/apiClient';

interface EventRow { id: string; title: string; venue: string; capacity: number; registeredCount: number; startsAt: string; timezone: string; }

export default function EventsScreen() {
  const { tokens } = useThemeTokens();
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiFetch<{ data: EventRow[] }>('/events')
      .then((r) => setEvents(r.data))
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  }, []);

  const rsvp = async (ev: EventRow) => {
    try {
      await apiFetch<{ data: { alreadyRegistered?: boolean } }>(`/events/${ev.id}/register`, { method: 'POST' });
      setEvents((prev) => prev.map((e) => (e.id === ev.id ? { ...e, registeredCount: Math.min(e.capacity, e.registeredCount + 1) } : e)));
      Alert.alert('Registered!', `Seat reserved for ${ev.title}.`);
    } catch (err) {
      Alert.alert('Registration failed', err instanceof Error ? err.message : 'Unable to register');
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={tokens.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Upcoming Events</Text>
      </View>
      {loading ? (
        <ActivityIndicator color={tokens.primary} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 10 }}
          renderItem={({ item }) => (
            <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
              <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 15 }}>{item.title}</Text>
              <Text style={{ color: tokens.textSecondary, fontSize: 12, marginTop: 4 }}>
                {item.venue} · {new Date(item.startsAt).toLocaleDateString()} ({item.timezone})
              </Text>
              <View style={styles.rowBetween}>
                <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>
                  {item.registeredCount} / {item.capacity} registered
                </Text>
                <Pressable onPress={() => void rsvp(item)} style={[styles.btn, { backgroundColor: tokens.primary }]}>
                  <Text style={{ color: tokens.onPrimary, fontWeight: '700', fontSize: 12 }}>Register</Text>
                </Pressable>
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
  card: { padding: 14, borderRadius: 10, borderWidth: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  btn: { minHeight: 36, paddingHorizontal: 16, borderRadius: 8, justifyContent: 'center' },
});
