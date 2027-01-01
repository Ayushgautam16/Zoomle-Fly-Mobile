import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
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
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import { apiFetch, MobileApiError, resolveMediaUrl } from '../src/services/apiClient';
import { useAuthStore } from '../src/store/useAuthStore';
import { useZoraStore } from '../src/store/useZoraStore';

interface ConvRow {
  id: string;
  isLocked: boolean;
  lastMessageAt: string;
  peer?: { userId: string; handle: string | null; displayName: string | null; avatarUrl?: string | null };
}

interface MsgRow {
  id: string;
  senderId: string;
  body: string;
  createdAt: string;
}

export default function MessagesScreen() {
  const { tokens } = useThemeTokens();
  const me = useAuthStore((s) => s.user);
  const [convs, setConvs] = useState<ConvRow[]>([]);
  const [active, setActive] = useState<ConvRow | null>(null);
  const [messages, setMessages] = useState<MsgRow[]>([]);
  const [unlockToken, setUnlockToken] = useState<string | null>(null);
  const [pinPrompt, setPinPrompt] = useState('');
  const [needsPin, setNeedsPin] = useState(false);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [peerQuery, setPeerQuery] = useState('');
  const [candidates, setCandidates] = useState<Array<{ userId: string; handle: string; displayName: string; avatarUrl?: string | null }>>([]);

  const openNewChat = async () => {
    setNewChatOpen(true);
    try {
      const r = await apiFetch<{ data: Array<{ userId: string; handle: string; displayName: string; avatarUrl?: string | null }> }>('/social/suggested');
      setCandidates(r.data);
    } catch {
      setCandidates([]);
    }
  };

  const searchPeers = async (q: string) => {
    setPeerQuery(q);
    if (!q.trim()) return;
    try {
      const r = await apiFetch<{ data: Array<{ userId: string; handle: string; displayName: string; avatarUrl?: string | null }> }>(`/social/search?q=${encodeURIComponent(q.trim())}`);
      setCandidates(r.data);
    } catch {
      // ignore transient
    }
  };

  const startConversation = async (peerUserId: string) => {
    try {
      const r = await apiFetch<{ data: ConvRow }>('/messages/conversations', {
        method: 'POST',
        body: JSON.stringify({ peerUserId }),
      });
      setNewChatOpen(false);
      setConvs((prev) => (prev.some((c) => c.id === r.data.id) ? prev : [r.data, ...prev]));
      void openConv(r.data);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to start conversation');
    }
  };

  const loadConvs = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data: ConvRow[] }>('/messages/conversations');
      setConvs(res.data);
    } catch {
      setConvs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadConvs();
  }, []);

  const openConv = async (conv: ConvRow, tokenOverride?: string) => {
    setActive(conv);
    setNeedsPin(false);
    setMessages([]);
    const tok = tokenOverride ?? (conv.isLocked ? unlockToken : null);
    try {
      const res = await apiFetch<{ data: MsgRow[] }>(`/messages/conversations/${conv.id}`, {
        headers: tok ? { 'x-chat-unlock-token': tok } : undefined,
      });
      setMessages(res.data);
      void apiFetch(`/messages/conversations/${conv.id}/read`, { method: 'POST' }).catch(() => undefined);
    } catch (err) {
      if (err instanceof MobileApiError && err.code === 'CHAT_LOCKED') {
        setNeedsPin(true);
      } else {
        Alert.alert('Unable to open chat', err instanceof Error ? err.message : 'Error');
      }
    }
  };

  const unlock = async () => {
    if (!active || !pinPrompt.trim()) return;
    try {
      const res = await apiFetch<{ data: { unlockToken: string } }>(
        `/messages/conversations/${active.id}/unlock`,
        { method: 'POST', body: JSON.stringify({ pin: pinPrompt.trim() }) },
      );
      setUnlockToken(res.data.unlockToken);
      setPinPrompt('');
      setNeedsPin(false);
      await openConv(active, res.data.unlockToken);
    } catch (err) {
      Alert.alert('Incorrect PIN', err instanceof Error ? err.message : 'Invalid lock PIN');
    }
  };

  const sendMsg = async () => {
    if (!active || !draft.trim()) return;
    try {
      const res = await apiFetch<{ data: MsgRow }>(`/messages/conversations/${active.id}`, {
        method: 'POST',
        headers: active.isLocked && unlockToken ? { 'x-chat-unlock-token': unlockToken } : undefined,
        body: JSON.stringify({
          body: draft.trim(),
          clientMsgId: `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        }),
      });
      setMessages((prev) => [...prev, res.data]);
      setDraft('');
    } catch (err) {
      Alert.alert('Send failed', err instanceof Error ? err.message : 'Could not send message');
    }
  };

  const confirmDeleteMessage = (msg: MsgRow) => {
    if (!active || msg.senderId !== me?.id) return;
    Alert.alert('Delete message?', 'Remove this message for both participants?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void apiFetch(`/messages/${msg.id}`, {
            method: 'DELETE',
            headers: active.isLocked && unlockToken ? { 'x-chat-unlock-token': unlockToken } : undefined,
          })
            .then(() => setMessages((prev) => prev.filter((m) => m.id !== msg.id)))
            .catch((err) => Alert.alert('Delete failed', err instanceof Error ? err.message : 'Error'));
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
        <Pressable
          onPress={() => {
            if (active) {
              setActive(null);
              setUnlockToken(null);
              setNeedsPin(false);
            } else {
              router.back();
            }
          }}
          style={styles.iconBtn}
        >
          <Ionicons name="arrow-back" size={22} color={tokens.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>
          {active ? active.peer?.displayName ?? '1-to-1 Chat' : 'Messages (1-to-1)'}
        </Text>
        {!active && (
          <Pressable accessibilityLabel="New message" onPress={() => void openNewChat()} style={styles.iconBtn}>
            <Ionicons name="create-outline" size={21} color={tokens.textPrimary} />
          </Pressable>
        )}
        {active?.isLocked && <Ionicons name="lock-closed" size={18} color={tokens.primary} style={{ marginRight: 6 }} />}
        <Pressable accessibilityLabel="Open Zora AI" onPress={() => useZoraStore.getState().setOpen(true)} style={styles.iconBtn}>
          <Ionicons name="sparkles-outline" size={20} color={tokens.textPrimary} />
        </Pressable>
      </View>

      {!active ? (
        loading ? (
          <ActivityIndicator color={tokens.primary} style={{ marginTop: 24 }} />
        ) : (
          <FlatList
            data={convs}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: 14, gap: 8 }}
            ListEmptyComponent={<Text style={{ color: tokens.textSecondary }}>No conversations yet.</Text>}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => void openConv(item)}
                style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}
              >
                <View style={[styles.avatar, { backgroundColor: tokens.elevated, overflow: 'hidden' }]}>
                  {item.isLocked ? (
                    <Ionicons name="lock-closed" size={18} color={tokens.textPrimary} />
                  ) : item.peer?.avatarUrl && resolveMediaUrl(item.peer.avatarUrl) ? (
                    <Image source={{ uri: resolveMediaUrl(item.peer.avatarUrl)! }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                  ) : (
                    <Ionicons name="person" size={18} color={tokens.textPrimary} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 15 }}>
                    {item.peer?.displayName ?? 'Zoomle Member'}
                  </Text>
                  <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>
                    @{item.peer?.handle ?? 'user'} · {item.isLocked ? 'Locked with PIN' : 'Tap to open'}
                  </Text>
                </View>
              </Pressable>
            )}
          />
        )
      ) : needsPin ? (
        <View style={[styles.lockCard, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
          <Ionicons name="lock-closed" size={32} color={tokens.primary} />
          <Text style={{ color: tokens.textPrimary, fontSize: 17, fontWeight: '700' }}>
            Conversation Locked
          </Text>
          <Text style={{ color: tokens.textSecondary, fontSize: 13, textAlign: 'center' }}>
            Server enforces PIN unlock before returning messages (HMAC-protected).
          </Text>
          <TextInput
            value={pinPrompt}
            onChangeText={setPinPrompt}
            placeholder="Enter 4–8 digit PIN"
            placeholderTextColor={tokens.textSecondary}
            keyboardType="number-pad"
            secureTextEntry
            style={[styles.input, { width: '100%', backgroundColor: tokens.canvas, color: tokens.textPrimary, borderColor: tokens.divider }]}
          />
          <Pressable onPress={() => void unlock()} style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}>
            <Text style={{ color: tokens.onPrimary, fontWeight: '700' }}>Unlock Chat</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <FlatList
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: 14, gap: 8 }}
            renderItem={({ item }) => {
              const mine = item.senderId === me?.id;
              return (
                <Pressable
                  onLongPress={() => confirmDeleteMessage(item)}
                  style={[
                    styles.bubble,
                    {
                      alignSelf: mine ? 'flex-end' : 'flex-start',
                      backgroundColor: mine ? tokens.primary : tokens.surface,
                      borderColor: tokens.divider,
                      borderWidth: mine ? 0 : 1,
                    },
                  ]}
                >
                  <Text style={{ color: mine ? tokens.onPrimary : tokens.textPrimary, fontSize: 14 }}>{item.body}</Text>
                </Pressable>
              );
            }}
          />
          <View style={[styles.footer, { backgroundColor: tokens.surface, borderTopColor: tokens.divider }]}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Write a message…"
              placeholderTextColor={tokens.textSecondary}
              style={[styles.input, { flex: 1, backgroundColor: tokens.canvas, color: tokens.textPrimary, borderColor: tokens.divider }]}
            />
            <Pressable onPress={() => void sendMsg()} style={[styles.sendBtn, { backgroundColor: tokens.primary }]}>
              <Ionicons name="arrow-up" size={18} color={tokens.onPrimary} />
            </Pressable>
          </View>
        </>
      )}
      <Modal visible={newChatOpen} animationType="slide" onRequestClose={() => setNewChatOpen(false)}>
        <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
          <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
            <Text style={[styles.title, { color: tokens.textPrimary }]}>New Message</Text>
            <Pressable onPress={() => setNewChatOpen(false)} style={styles.iconBtn}>
              <Ionicons name="close" size={22} color={tokens.textPrimary} />
            </Pressable>
          </View>
          <View style={{ padding: 12 }}>
            <TextInput
              value={peerQuery}
              onChangeText={(t) => void searchPeers(t)}
              placeholder="Search people by name or @handle…"
              placeholderTextColor={tokens.textSecondary}
              style={[styles.input, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]}
            />
          </View>
          <FlatList
            data={candidates}
            keyExtractor={(c) => c.userId}
            contentContainerStyle={{ paddingHorizontal: 12, gap: 8 }}
            renderItem={({ item }) => (
              <Pressable onPress={() => void startConversation(item.userId)} style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
                <View style={[styles.avatar, { backgroundColor: tokens.elevated, overflow: 'hidden' }]}>
                  {item.avatarUrl && resolveMediaUrl(item.avatarUrl) ? (
                    <Image source={{ uri: resolveMediaUrl(item.avatarUrl)! }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                  ) : (
                    <Ionicons name="person" size={18} color={tokens.textPrimary} />
                  )}
                </View>
                <View>
                  <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 14 }}>{item.displayName}</Text>
                  <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>@{item.handle}</Text>
                </View>
              </Pressable>
            )}
          />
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
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, borderWidth: 0.75 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  lockCard: { margin: 16, padding: 20, borderRadius: 12, borderWidth: 0.75, alignItems: 'center', gap: 10 },
  input: { minHeight: 42, borderRadius: 21, borderWidth: 0.75, paddingHorizontal: 14, fontSize: 14 },
  primaryBtn: { width: '100%', minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  bubble: { maxWidth: '80%', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 16 },
  footer: { flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 0.75, alignItems: 'center' },
  sendBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
