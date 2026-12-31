import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../../src/hooks/useThemeTokens';
import { apiFetch } from '../../src/services/apiClient';

interface CommunityRow {
  id: string;
  name: string;
  description?: string | null;
  rules?: string | null;
  visibility: string;
  membersCount: number;
}
interface CommunityMemberRow {
  userId: string;
  role: string;
  status: string;
  handle: string;
  displayName: string;
}
interface CommunityDetail extends CommunityRow {
  myMembership?: { role: string; status: string } | null;
  members?: CommunityMemberRow[];
}

interface CommunityPost {
  id: string;
  body: string;
  createdAt: string;
}

export default function CommunitiesTab() {
  const { tokens } = useThemeTokens();
  const [items, setItems] = useState<CommunityRow[]>([]);
  const [joinedIds, setJoinedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<CommunityDetail | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [postDraft, setPostDraft] = useState('');
  const [showManage, setShowManage] = useState(false);
  const [editRules, setEditRules] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data: CommunityRow[] }>('/communities');
      setItems(res.data);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const join = async (c: CommunityRow) => {
    try {
      const res = await apiFetch<{ data: { status: string } }>(`/communities/${c.id}/join`, {
        method: 'POST',
      });
      if (!joinedIds.has(c.id)) {
        const next = new Set(joinedIds);
        next.add(c.id);
        setJoinedIds(next);
        if (res.data.status === 'active') {
          setItems((prev) =>
            prev.map((row) =>
              row.id === c.id ? { ...row, membersCount: row.membersCount + 1 } : row,
            ),
          );
        }
      }
      Alert.alert(
        res.data.status === 'pending' ? 'Request Sent' : 'Joined!',
        res.data.status === 'pending'
          ? 'Private community join request pending moderator approval.'
          : `Welcome to ${c.name}.`,
      );
    } catch (err) {
      Alert.alert('Join failed', err instanceof Error ? err.message : 'Unable to join community');
    }
  };

  const openCommunity = async (c: CommunityRow) => {
    setActive(c);
    setPosts([]);
    setShowManage(false);
    try {
      const [detRes, postRes] = await Promise.all([
        apiFetch<{ data: CommunityDetail }>(`/communities/${c.id}`),
        apiFetch<{ data: CommunityPost[] }>(`/communities/${c.id}/posts`).catch(() => ({ data: [] as CommunityPost[] })),
      ]);
      setActive(detRes.data);
      setEditRules(detRes.data.rules ?? '');
      setPosts(postRes.data);
    } catch {
      setPosts([]);
    }
  };

  const saveRules = async () => {
    if (!active) return;
    try {
      const res = await apiFetch<{ data: CommunityRow }>(`/communities/${active.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ rules: editRules.trim() || null }),
      });
      setActive((prev) => (prev ? { ...prev, rules: res.data.rules } : prev));
      Alert.alert('Saved', 'Community rules updated.');
    } catch (err) {
      Alert.alert('Update failed', err instanceof Error ? err.message : 'Owner access required');
    }
  };

  const moderateMember = async (member: CommunityMemberRow, action: 'approve' | 'remove' | 'promote_moderator' | 'demote_member') => {
    if (!active) return;
    try {
      await apiFetch(`/communities/${active.id}/members/${member.userId}/moderate`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      const det = await apiFetch<{ data: CommunityDetail }>(`/communities/${active.id}`);
      setActive(det.data);
      Alert.alert('Updated', `Member ${action.replace('_', ' ')} completed.`);
    } catch (err) {
      Alert.alert('Action failed', err instanceof Error ? err.message : 'Unable to moderate member');
    }
  };

  const submitPost = async () => {
    if (!active || !postDraft.trim()) return;
    try {
      const res = await apiFetch<{ data: CommunityPost }>(`/communities/${active.id}/posts`, {
        method: 'POST',
        body: JSON.stringify({ body: postDraft.trim() }),
      });
      setPosts((prev) => [res.data, ...prev]);
      setPostDraft('');
    } catch (err) {
      Alert.alert('Post failed', err instanceof Error ? err.message : 'Join this community first.');
    }
  };

  const createCommunity = async () => {
    if (!newName.trim()) return;
    const slug = `${newName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}-${Date.now().toString(36).slice(-4)}`;
    try {
      await apiFetch('/communities', {
        method: 'POST',
        body: JSON.stringify({ slug, name: newName.trim(), description: newDesc.trim() || undefined }),
      });
      setNewName('');
      setNewDesc('');
      setShowCreate(false);
      await load();
    } catch (err) {
      Alert.alert('Create failed', err instanceof Error ? err.message : 'Unable to create community');
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
        <Text style={[styles.heading, { color: tokens.textPrimary }]}>Communities</Text>
          <Pressable
            onPress={() => setShowCreate(true)}
            style={[styles.btn, { backgroundColor: tokens.primary }]}
          >
            <Text style={{ color: tokens.onPrimary, fontWeight: '700', fontSize: 13 }}>+ Create</Text>
          </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator color={tokens.primary} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 10 }}
          ListEmptyComponent={
            <Text style={{ color: tokens.textSecondary, padding: 16 }}>
              Sign in or check back for communities.
            </Text>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => void openCommunity(item)}
              style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 15 }}>{item.name}</Text>
                <Text style={{ color: tokens.textSecondary, fontSize: 12, marginTop: 2 }}>
                  {item.visibility} · {item.membersCount} members
                </Text>
              </View>
              <Pressable
                onPress={() => void join(item)}
                style={[
                  styles.btn,
                  {
                    backgroundColor: joinedIds.has(item.id) ? tokens.selectedSurface : tokens.primary,
                    borderWidth: joinedIds.has(item.id) ? 1 : 0,
                    borderColor: tokens.primary,
                  },
                ]}
              >
                <Text
                  style={{
                    color: joinedIds.has(item.id) ? tokens.textPrimary : tokens.onPrimary,
                    fontWeight: '700',
                    fontSize: 12,
                  }}
                >
                  {joinedIds.has(item.id) ? 'Joined' : 'Join'}
                </Text>
              </Pressable>
            </Pressable>
          )}
        />
      )}

      {/* Community Detail Modal */}
      <Modal visible={Boolean(active)} animationType="slide" onRequestClose={() => setActive(null)}>
        <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
          <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heading, { color: tokens.textPrimary }]}>{active?.name}</Text>
              {active?.rules ? (
                <Text numberOfLines={1} style={{ color: tokens.textSecondary, fontSize: 11 }}>{active.rules}</Text>
              ) : null}
            </View>
            {active?.myMembership && ['owner', 'moderator'].includes(active.myMembership.role) && (
              <Pressable onPress={() => setShowManage((v) => !v)} style={[styles.btn, { borderColor: tokens.divider, borderWidth: 0.75, marginRight: 6 }]}>
                <Text style={{ color: tokens.textPrimary, fontSize: 12, fontWeight: '700' }}>{showManage ? 'Posts' : 'Manage'}</Text>
              </Pressable>
            )}
            <Pressable onPress={() => setActive(null)} style={{ padding: 8 }}>
              <Ionicons name="close" size={24} color={tokens.textPrimary} />
            </Pressable>
          </View>
          {showManage && active ? (
            <FlatList
              data={active.members ?? []}
              keyExtractor={(m) => m.userId}
              contentContainerStyle={{ padding: 14, gap: 10 }}
              ListHeaderComponent={
                active.myMembership?.role === 'owner' ? (
                  <View style={[styles.postCard, { backgroundColor: tokens.surface, borderColor: tokens.divider, gap: 8, marginBottom: 6 }]}>
                    <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 14 }}>Community Rules (Owner)</Text>
                    <TextInput
                      value={editRules}
                      onChangeText={setEditRules}
                      placeholder="Set community guidelines…"
                      placeholderTextColor={tokens.textSecondary}
                      multiline
                      style={[styles.input, { minHeight: 68, backgroundColor: tokens.canvas, color: tokens.textPrimary, borderColor: tokens.divider, paddingTop: 8 }]}
                    />
                    <Pressable onPress={() => void saveRules()} style={[styles.btn, { backgroundColor: tokens.primary }]}>
                      <Text style={{ color: tokens.onPrimary, fontWeight: '700', fontSize: 12 }}>Save Rules</Text>
                    </Pressable>
                  </View>
                ) : undefined
              }
              renderItem={({ item }) => (
                <View style={[styles.postCard, { backgroundColor: tokens.surface, borderColor: tokens.divider, gap: 6 }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 14 }}>{item.displayName} (@{item.handle})</Text>
                    <Text style={{ color: tokens.textSecondary, fontSize: 11, fontWeight: '700' }}>{item.role.toUpperCase()} · {item.status.toUpperCase()}</Text>
                  </View>
                  {item.role !== 'owner' && (
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                      {item.status === 'pending' && (
                        <Pressable onPress={() => void moderateMember(item, 'approve')} style={[styles.btn, { backgroundColor: tokens.primary }]}>
                          <Text style={{ color: tokens.onPrimary, fontSize: 11, fontWeight: '700' }}>Approve</Text>
                        </Pressable>
                      )}
                      {active.myMembership?.role === 'owner' && item.role === 'member' && item.status === 'active' && (
                        <Pressable onPress={() => void moderateMember(item, 'promote_moderator')} style={[styles.btn, { borderColor: tokens.divider, borderWidth: 0.75 }]}>
                          <Text style={{ color: tokens.textPrimary, fontSize: 11, fontWeight: '600' }}>Make Mod</Text>
                        </Pressable>
                      )}
                      {active.myMembership?.role === 'owner' && item.role === 'moderator' && (
                        <Pressable onPress={() => void moderateMember(item, 'demote_member')} style={[styles.btn, { borderColor: tokens.divider, borderWidth: 0.75 }]}>
                          <Text style={{ color: tokens.textPrimary, fontSize: 11, fontWeight: '600' }}>Demote</Text>
                        </Pressable>
                      )}
                      <Pressable onPress={() => Alert.alert('Remove member?', `Remove @${item.handle}?`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => void moderateMember(item, 'remove') }])} style={[styles.btn, { borderColor: tokens.danger, borderWidth: 0.75 }]}>
                        <Text style={{ color: tokens.danger, fontSize: 11, fontWeight: '700' }}>Remove</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              )}
            />
          ) : (
            <>
              <FlatList
                data={posts}
                keyExtractor={(p) => p.id}
                contentContainerStyle={{ padding: 14, gap: 10 }}
                ListEmptyComponent={<Text style={{ color: tokens.textSecondary }}>No posts yet (or membership required).</Text>}
                renderItem={({ item }) => (
                  <View style={[styles.postCard, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
                    <Text style={{ color: tokens.textPrimary, fontSize: 14 }}>{item.body}</Text>
                  </View>
                )}
              />
              <View style={[styles.inputRow, { backgroundColor: tokens.surface, borderTopColor: tokens.divider }]}>
                <TextInput
                  value={postDraft}
                  onChangeText={setPostDraft}
                  placeholder="Write a community post…"
                  placeholderTextColor={tokens.textSecondary}
                  style={[styles.input, { flex: 1, backgroundColor: tokens.canvas, color: tokens.textPrimary, borderColor: tokens.divider }]}
                />
                <Pressable onPress={() => void submitPost()} style={[styles.btn, { backgroundColor: tokens.primary }]}>
                  <Text style={{ color: tokens.onPrimary, fontWeight: '700' }}>Post</Text>
                </Pressable>
              </View>
            </>
          )}
        </SafeAreaView>
      </Modal>

      {/* Create Community Modal */}
      <Modal visible={showCreate} transparent animationType="fade" onRequestClose={() => setShowCreate(false)}>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
            <Text style={{ color: tokens.textPrimary, fontSize: 17, fontWeight: '700' }}>Create Community</Text>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Community name"
              placeholderTextColor={tokens.textSecondary}
              style={[styles.input, { backgroundColor: tokens.canvas, color: tokens.textPrimary, borderColor: tokens.divider }]}
            />
            <TextInput
              value={newDesc}
              onChangeText={setNewDesc}
              placeholder="Short description"
              placeholderTextColor={tokens.textSecondary}
              style={[styles.input, { backgroundColor: tokens.canvas, color: tokens.textPrimary, borderColor: tokens.divider }]}
            />
            <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
              <Pressable onPress={() => setShowCreate(false)} style={[styles.btn, { borderColor: tokens.divider, borderWidth: 1 }]}>
                <Text style={{ color: tokens.textPrimary }}>Cancel</Text>
              </Pressable>
              <Pressable onPress={() => void createCommunity()} style={[styles.btn, { backgroundColor: tokens.primary }]}>
                <Text style={{ color: tokens.onPrimary, fontWeight: '700' }}>Create</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 0.75 },
  heading: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  card: { padding: 12, borderRadius: 10, borderWidth: 0.75, flexDirection: 'row', alignItems: 'center', gap: 10 },
  postCard: { padding: 12, borderRadius: 10, borderWidth: 0.75 },
  btn: { minHeight: 34, paddingHorizontal: 14, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  inputRow: { flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 0.75, alignItems: 'center' },
  input: { minHeight: 40, borderRadius: 8, borderWidth: 0.75, paddingHorizontal: 12, fontSize: 14 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 },
  sheet: { padding: 18, borderRadius: 14, borderWidth: 1, gap: 10 },
});
