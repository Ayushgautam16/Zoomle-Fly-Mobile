import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import { apiFetch, resolveMediaUrl } from '../src/services/apiClient';
import { useAuthStore } from '../src/store/useAuthStore';

interface ChallengeRow { id: string; kind: string; title: string; description: string | null; }
interface Question { id: string; prompt: string; options: string[]; points: number; }
interface LeaderRow { rank: number; userId: string; handle: string; displayName: string; avatarUrl: string | null; totalScore: number; attemptsCount: number; }

export default function ChallengesScreen() {
  const { tokens } = useThemeTokens();
  const me = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<'list' | 'leaderboard'>('list');
  const [items, setItems] = useState<ChallengeRow[]>([]);
  const [leaders, setLeaders] = useState<LeaderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [leaderLoading, setLeaderLoading] = useState(false);
  const [leaderErr, setLeaderErr] = useState<string | null>(null);
  const [active, setActive] = useState<(ChallengeRow & { questions: Question[] }) | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    void apiFetch<{ data: ChallengeRow[] }>('/challenges')
      .then((r) => setItems(r.data))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  const loadLeaderboard = async () => {
    setLeaderLoading(true);
    setLeaderErr(null);
    try {
      const r = await apiFetch<{ data: LeaderRow[] }>('/challenges/leaderboard');
      setLeaders(r.data);
    } catch (err) {
      setLeaderErr(err instanceof Error ? err.message : 'Unable to load leaderboard');
    } finally {
      setLeaderLoading(false);
    }
  };

  const switchTab = (next: 'list' | 'leaderboard') => {
    setTab(next);
    if (next === 'leaderboard') void loadLeaderboard();
  };

  const open = async (id: string) => {
    try {
      const res = await apiFetch<{ data: ChallengeRow & { questions: Question[] } }>(`/challenges/${id}`);
      setAnswers({});
      setActive(res.data);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not load challenge');
    }
  };

  const submit = async () => {
    if (!active) return;
    try {
      const res = await apiFetch<{ data: { score: number; maxScore: number } }>(`/challenges/${active.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers }),
      });
      Alert.alert('Submitted!', `Your server-verified score: ${res.data.score} / ${res.data.maxScore}`);
      setActive(null);
      if (tab === 'leaderboard') void loadLeaderboard();
    } catch (err) {
      Alert.alert('Submit failed', err instanceof Error ? err.message : 'Unable to submit');
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
        <Pressable accessibilityLabel="Back" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={tokens.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Puzzles, Tasks & Quizzes</Text>
      </View>

      <View style={[styles.tabBar, { borderBottomColor: tokens.divider }]}>
        {(['list', 'leaderboard'] as const).map((k) => (
          <Pressable
            key={k}
            onPress={() => switchTab(k)}
            style={[styles.tabBtn, tab === k && { borderBottomWidth: 2, borderBottomColor: tokens.primary }]}
          >
            <Text style={{ color: tab === k ? tokens.textPrimary : tokens.textSecondary, fontWeight: '700', fontSize: 13 }}>
              {k === 'list' ? 'Challenges' : 'Leaderboard'}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'leaderboard' ? (
        leaderLoading ? (
          <ActivityIndicator color={tokens.primary} style={{ marginTop: 24 }} />
        ) : leaderErr ? (
          <Text style={{ color: tokens.danger, textAlign: 'center', marginTop: 24, padding: 16 }}>{leaderErr}</Text>
        ) : (
          <FlatList
            data={leaders}
            keyExtractor={(l) => l.userId}
            contentContainerStyle={{ padding: 14, gap: 8 }}
            ListEmptyComponent={<Text style={{ color: tokens.textSecondary, textAlign: 'center', marginTop: 24 }}>No challenge scores recorded yet.</Text>}
            renderItem={({ item }) => {
              const isMe = me?.id === item.userId;
              const av = resolveMediaUrl(item.avatarUrl);
              return (
                <Pressable
                  onPress={() => router.push(`/u/${item.handle}`)}
                  style={[
                    styles.leaderRow,
                    {
                      backgroundColor: isMe ? tokens.selectedSurface : tokens.surface,
                      borderColor: isMe ? tokens.primary : tokens.divider,
                    },
                  ]}
                >
                  <Text style={{ color: tokens.textPrimary, fontWeight: '800', width: 28, fontSize: 14 }}>#{item.rank}</Text>
                  {av ? (
                    <Image source={{ uri: av }} style={styles.avatar} contentFit="cover" />
                  ) : (
                    <View style={[styles.avatar, { backgroundColor: tokens.elevated, alignItems: 'center', justifyContent: 'center' }]}>
                      <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 13 }}>{item.displayName[0]?.toUpperCase()}</Text>
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 14 }}>
                      {item.displayName} {isMe ? '(You)' : ''}
                    </Text>
                    <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>
                      @{item.handle} · {item.attemptsCount} {item.attemptsCount === 1 ? 'attempt' : 'attempts'}
                    </Text>
                  </View>
                  <Text style={{ color: tokens.textPrimary, fontWeight: '800', fontSize: 15 }}>{item.totalScore} pts</Text>
                </Pressable>
              );
            }}
          />
        )
      ) : loading ? (
        <ActivityIndicator color={tokens.primary} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 10 }}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => void open(item.id)}
              style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}
            >
              <Text style={{ color: tokens.primary, fontSize: 11, fontWeight: '700', textTransform: 'uppercase' }}>
                {item.kind}
              </Text>
              <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 15, marginTop: 2 }}>
                {item.title}
              </Text>
              <Text style={{ color: tokens.textSecondary, fontSize: 12, marginTop: 4 }}>
                {item.description ?? 'Tap to attempt (server-scored, non-cash).'}
              </Text>
            </Pressable>
          )}
        />
      )}

      <Modal visible={Boolean(active)} animationType="slide" onRequestClose={() => setActive(null)}>
        <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
          <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
            <Text style={[styles.title, { color: tokens.textPrimary }]}>{active?.title}</Text>
            <Pressable onPress={() => setActive(null)} style={styles.iconBtn}>
              <Ionicons name="close" size={24} color={tokens.textPrimary} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
            {active?.questions.map((q, idx) => (
              <View key={q.id} style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider, gap: 8 }]}>
                <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 15 }}>
                  {idx + 1}. {q.prompt} ({q.points} pts)
                </Text>
                {q.options.map((opt) => (
                  <Pressable
                    key={opt}
                    onPress={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                    style={[
                      styles.optBtn,
                      {
                        borderColor: answers[q.id] === opt ? tokens.primary : tokens.divider,
                        backgroundColor: answers[q.id] === opt ? tokens.selectedSurface : tokens.canvas,
                      },
                    ]}
                  >
                    <Text style={{ color: answers[q.id] === opt ? tokens.primary : tokens.textPrimary, fontWeight: '600' }}>
                      {opt}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ))}
            <Pressable onPress={() => void submit()} style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}>
              <Text style={{ color: tokens.onPrimary, fontWeight: '700', fontSize: 14 }}>Submit Answers</Text>
            </Pressable>
          </ScrollView>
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
  tabBar: { flexDirection: 'row', borderBottomWidth: 0.75 },
  tabBtn: { flex: 1, paddingVertical: 11, alignItems: 'center' },
  leaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 10, borderWidth: 0.75 },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  card: { padding: 12, borderRadius: 10, borderWidth: 0.75 },
  optBtn: { padding: 12, borderRadius: 8, borderWidth: 1 },
  primaryBtn: { minHeight: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
