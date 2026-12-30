import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import { apiFetch } from '../src/services/apiClient';

interface CourseRow { id: string; title: string; category: string; isPremium: boolean; _count?: { lessons: number; enrollments: number }; }
interface EventRow { id: string; title: string; venue: string; capacity: number; registeredCount: number; startsAt: string; }
interface ChallengeRow { id: string; kind: string; title: string; description: string | null; }
interface PlanRow { id: string; code: string; name: string; billingCycle: string; priceInrPaisa: number; priceNprPaisa: number; }

export default function CoursesScreen() {
  const { tokens } = useThemeTokens();
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiFetch<{ data: CourseRow[] }>('/courses')
      .then((r) => setCourses(r.data))
      .catch(() => setCourses([]))
      .finally(() => setLoading(false));
  }, []);

  const enroll = async (c: CourseRow) => {
    try {
      await apiFetch(`/courses/${c.id}/enroll`, { method: 'POST' });
      Alert.alert('Enrolled!', `You are now enrolled in ${c.title}.`);
    } catch (err) {
      Alert.alert('Enrollment blocked', err instanceof Error ? err.message : 'Premium required or error');
    }
  };

  void (null as unknown as EventRow); void (null as unknown as ChallengeRow); void (null as unknown as PlanRow);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={tokens.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Learn & Courses (LMS)</Text>
      </View>
      {loading ? (
        <ActivityIndicator color={tokens.primary} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={courses}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 10 }}
          renderItem={({ item }) => (
            <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 15 }}>{item.title}</Text>
                <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>
                  {item.category} · {item._count?.lessons ?? 0} lessons · {item.isPremium ? 'Premium' : 'Free'}
                </Text>
              </View>
              <Pressable onPress={() => void enroll(item)} style={[styles.btn, { backgroundColor: tokens.primary }]}>
                <Text style={{ color: tokens.onPrimary, fontWeight: '700', fontSize: 12 }}>Enroll</Text>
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
  header: { flexDirection: 'row', alignItems: 'center', padding: 10, borderBottomWidth: 1, gap: 8 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 18, fontWeight: '700' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 10, borderWidth: 1 },
  btn: { minHeight: 36, paddingHorizontal: 14, borderRadius: 8, justifyContent: 'center' },
});
