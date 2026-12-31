import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import { apiFetch } from '../src/services/apiClient';

interface CourseRow { id: string; title: string; category: string; isPremium: boolean; _count?: { lessons: number; enrollments: number }; }
interface Achievements {
  enrolledCount: number;
  completedCount: number;
  achievements: Array<{ courseId: string; title: string; category: string; progressPct: number; badge: string }>;
}

export default function CoursesScreen() {
  const { tokens } = useThemeTokens();
  const [tab, setTab] = useState<'courses' | 'achievements'>('courses');
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [ach, setAch] = useState<Achievements | null>(null);
  const [loading, setLoading] = useState(true);
  const [achLoading, setAchLoading] = useState(false);

  useEffect(() => {
    void apiFetch<{ data: CourseRow[] }>('/courses')
      .then((r) => setCourses(r.data))
      .catch(() => setCourses([]))
      .finally(() => setLoading(false));
  }, []);

  const loadAchievements = async () => {
    setAchLoading(true);
    try {
      const r = await apiFetch<{ data: Achievements }>('/courses/achievements/me');
      setAch(r.data);
    } catch {
      setAch({ enrolledCount: 0, completedCount: 0, achievements: [] });
    } finally {
      setAchLoading(false);
    }
  };

  const switchTab = (next: 'courses' | 'achievements') => {
    setTab(next);
    if (next === 'achievements') void loadAchievements();
  };

  const enroll = async (c: CourseRow) => {
    try {
      await apiFetch(`/courses/${c.id}/enroll`, { method: 'POST' });
      Alert.alert('Enrolled!', `You are now enrolled in ${c.title}.`);
    } catch (err) {
      Alert.alert('Enrollment blocked', err instanceof Error ? err.message : 'Premium required or error');
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
        <Pressable accessibilityLabel="Back" onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={tokens.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Learn & Courses (LMS)</Text>
      </View>

      <View style={[styles.tabBar, { borderBottomColor: tokens.divider }]}>
        {(['courses', 'achievements'] as const).map((k) => (
          <Pressable
            key={k}
            onPress={() => switchTab(k)}
            style={[styles.tabBtn, tab === k && { borderBottomWidth: 2, borderBottomColor: tokens.primary }]}
          >
            <Text style={{ color: tab === k ? tokens.textPrimary : tokens.textSecondary, fontWeight: '700', fontSize: 13 }}>
              {k === 'courses' ? 'All Courses' : 'Achievements'}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'achievements' ? (
        achLoading ? (
          <ActivityIndicator color={tokens.primary} style={{ marginTop: 24 }} />
        ) : (
          <FlatList
            data={ach?.achievements ?? []}
            keyExtractor={(a) => a.courseId}
            contentContainerStyle={{ padding: 14, gap: 10 }}
            ListHeaderComponent={
              <View style={[styles.kpiRow, { marginBottom: 4 }]}>
                <View style={[styles.kpiCard, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
                  <Text style={{ color: tokens.textSecondary, fontSize: 11 }}>Enrolled</Text>
                  <Text style={{ color: tokens.textPrimary, fontSize: 22, fontWeight: '800' }}>{ach?.enrolledCount ?? 0}</Text>
                </View>
                <View style={[styles.kpiCard, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
                  <Text style={{ color: tokens.textSecondary, fontSize: 11 }}>Completed Badges</Text>
                  <Text style={{ color: tokens.textPrimary, fontSize: 22, fontWeight: '800' }}>{ach?.completedCount ?? 0}</Text>
                </View>
              </View>
            }
            ListEmptyComponent={
              <Text style={{ color: tokens.textSecondary, textAlign: 'center', marginTop: 20 }}>
                Complete all lessons in an enrolled course to earn your first badge.
              </Text>
            }
            renderItem={({ item }) => (
              <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
                <Ionicons name="ribbon-outline" size={24} color={tokens.textPrimary} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 14 }}>{item.title}</Text>
                  <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>{item.badge} · {item.category} · {item.progressPct}%</Text>
                </View>
              </View>
            )}
          />
        )
      ) : loading ? (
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
                  {item.category} · {item._count?.lessons ?? 0} {(item._count?.lessons ?? 0) === 1 ? 'lesson' : 'lessons'} · {item.isPremium ? 'Premium' : 'Free'}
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
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 0.75, gap: 6 },
  iconBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  tabBar: { flexDirection: 'row', borderBottomWidth: 0.75 },
  tabBtn: { flex: 1, paddingVertical: 11, alignItems: 'center' },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiCard: { flex: 1, padding: 12, borderRadius: 10, borderWidth: 0.75 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 10, borderWidth: 0.75 },
  btn: { minHeight: 34, paddingHorizontal: 14, borderRadius: 8, justifyContent: 'center' },
});
