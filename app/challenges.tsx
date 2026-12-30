import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import { apiFetch } from '../src/services/apiClient';

interface ChallengeRow { id: string; kind: string; title: string; description: string | null; }
interface Question { id: string; prompt: string; options: string[]; points: number; }

export default function ChallengesScreen() {
  const { tokens } = useThemeTokens();
  const [items, setItems] = useState<ChallengeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<(ChallengeRow & { questions: Question[] }) | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    void apiFetch<{ data: ChallengeRow[] }>('/challenges')
      .then((r) => setItems(r.data))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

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
    } catch (err) {
      Alert.alert('Submit failed', err instanceof Error ? err.message : 'Unable to submit');
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={tokens.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Puzzles, Tasks & Quizzes</Text>
      </View>
      {loading ? (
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
  header: { flexDirection: 'row', alignItems: 'center', padding: 10, borderBottomWidth: 1, gap: 8 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 18, fontWeight: '700' },
  card: { padding: 14, borderRadius: 10, borderWidth: 1 },
  optBtn: { padding: 12, borderRadius: 8, borderWidth: 1 },
  primaryBtn: { minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
