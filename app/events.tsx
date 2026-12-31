import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import { apiFetch, MobileApiError } from '../src/services/apiClient';
import { useAuthStore } from '../src/store/useAuthStore';

interface EventRow { id: string; organizerId?: string; title: string; venue: string; capacity: number; registeredCount: number; startsAt: string; timezone: string; }
interface AttendeeRow { userId: string; handle: string; displayName: string; registeredAt: string; }

export default function EventsScreen() {
  const { tokens } = useThemeTokens();
  const me = useAuthStore((s) => s.user);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [attendeeEvent, setAttendeeEvent] = useState<EventRow | null>(null);
  const [attendees, setAttendees] = useState<AttendeeRow[]>([]);
  const [attLoading, setAttLoading] = useState(false);
  const [attQuery, setAttQuery] = useState('');
  const [attErr, setAttErr] = useState<string | null>(null);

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

  const openAttendees = async (ev: EventRow) => {
    setAttendeeEvent(ev);
    setAttendees([]);
    setAttQuery('');
    setAttErr(null);
    setAttLoading(true);
    try {
      const r = await apiFetch<{ data: AttendeeRow[] }>(`/events/${ev.id}/attendees`);
      setAttendees(r.data);
    } catch (err) {
      setAttErr(err instanceof MobileApiError && err.status === 403 ? 'Attendee list is restricted to the event organizer.' : 'Unable to load attendees.');
    } finally {
      setAttLoading(false);
    }
  };

  const filteredAttendees = attendees.filter((a) => {
    const q = attQuery.trim().toLowerCase();
    if (!q) return true;
    return a.displayName.toLowerCase().includes(q) || a.handle.toLowerCase().includes(q);
  });

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
        <Pressable accessibilityLabel="Back" onPress={() => router.back()} style={styles.iconBtn}>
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
          renderItem={({ item }) => {
            const isOrganizer = Boolean(me?.id && item.organizerId === me.id);
            const pct = item.capacity > 0 ? Math.min(100, Math.round((item.registeredCount / item.capacity) * 100)) : 0;
            return (
              <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
                <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 15 }}>{item.title}</Text>
                <Text style={{ color: tokens.textSecondary, fontSize: 12, marginTop: 4 }}>
                  {item.venue} · {new Date(item.startsAt).toLocaleDateString()} ({item.timezone})
                </Text>
                <View style={[styles.capTrack, { backgroundColor: tokens.elevated }]}>
                  <View style={[styles.capFill, { width: `${pct}%`, backgroundColor: tokens.primary }]} />
                </View>
                <View style={styles.rowBetween}>
                  <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>
                    {item.registeredCount} / {item.capacity} registered
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {isOrganizer && (
                      <Pressable onPress={() => void openAttendees(item)} style={[styles.btnOutline, { borderColor: tokens.divider }]}>
                        <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 12 }}>Attendees</Text>
                      </Pressable>
                    )}
                    <Pressable onPress={() => void rsvp(item)} style={[styles.btn, { backgroundColor: tokens.primary }]}>
                      <Text style={{ color: tokens.onPrimary, fontWeight: '700', fontSize: 12 }}>Register</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}

      <Modal visible={Boolean(attendeeEvent)} animationType="slide" onRequestClose={() => setAttendeeEvent(null)}>
        <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
          <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
            <Text numberOfLines={1} style={[styles.title, { color: tokens.textPrimary }]}>
              Attendees · {attendeeEvent?.title}
            </Text>
            <Pressable onPress={() => setAttendeeEvent(null)} style={styles.iconBtn}>
              <Ionicons name="close" size={24} color={tokens.textPrimary} />
            </Pressable>
          </View>
          <View style={{ padding: 12 }}>
            <TextInput
              value={attQuery}
              onChangeText={setAttQuery}
              placeholder="Search attendees…"
              placeholderTextColor={tokens.textSecondary}
              style={[styles.searchInput, { backgroundColor: tokens.elevated, borderColor: tokens.divider, color: tokens.textPrimary }]}
            />
          </View>
          {attLoading ? (
            <ActivityIndicator color={tokens.primary} style={{ marginTop: 20 }} />
          ) : attErr ? (
            <Text style={{ color: tokens.danger, textAlign: 'center', padding: 16 }}>{attErr}</Text>
          ) : (
            <FlatList
              data={filteredAttendees}
              keyExtractor={(a) => a.userId}
              contentContainerStyle={{ paddingHorizontal: 12, gap: 8 }}
              ListEmptyComponent={<Text style={{ color: tokens.textSecondary, textAlign: 'center', marginTop: 20 }}>No attendees found.</Text>}
              renderItem={({ item }) => (
                <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
                  <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 14 }}>{item.displayName}</Text>
                  <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>
                    @{item.handle} · Registered {new Date(item.registeredAt).toLocaleDateString()}
                  </Text>
                </View>
              )}
            />
          )}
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
  card: { padding: 12, borderRadius: 10, borderWidth: 0.75 },
  capTrack: { height: 4, borderRadius: 2, marginTop: 8, overflow: 'hidden' },
  capFill: { height: '100%' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  btn: { minHeight: 34, paddingHorizontal: 14, borderRadius: 8, justifyContent: 'center' },
  btnOutline: { minHeight: 34, paddingHorizontal: 12, borderRadius: 8, borderWidth: 0.75, justifyContent: 'center' },
  searchInput: { height: 40, borderRadius: 10, borderWidth: 0.75, paddingHorizontal: 12, fontSize: 14 },
});
