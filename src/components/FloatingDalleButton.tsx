import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../hooks/useThemeTokens';
import { MOBILE_STRINGS } from '../localization';
import { apiFetch, MobileApiError } from '../services/apiClient';
import { useAuthStore } from '../store/useAuthStore';
import { usePreferencesStore } from '../store/usePreferencesStore';
import { useZoraStore } from '../store/useZoraStore';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  isError?: boolean;
}

interface ConvSummary {
  id: string;
  title: string;
  createdAt: string;
}

/**
 * Persistent Zora AI Assistant FAB & Chat Modal (monochrome B&W Instagram-clean style).
 * Reuses existing `/ai/dalle/*` backend routes for API backward compatibility.
 * Displays honest provider-unconfigured notice when live API key is absent.
 */
export function FloatingDalleButton({ bottomOffset = 68, hideFab = false }: { bottomOffset?: number; hideFab?: boolean }) {
  const user = useAuthStore((s) => s.user);
  const { tokens, isDark } = useThemeTokens();
  const locale = usePreferencesStore((s) => s.locale);
  const t = MOBILE_STRINGS[locale];

  const open = useZoraStore((s) => s.open);
  const setOpen = useZoraStore((s) => s.setOpen);
  const [showHistory, setShowHistory] = useState(false);
  const [draft, setDraft] = useState('');
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [history, setHistory] = useState<ConvSummary[]>([]);
  const [quota, setQuota] = useState<{ usedToday: number; dailyLimit: number } | null>(null);
  const [aiMode, setAiMode] = useState<'live' | 'unconfigured' | null>(null);
  const [sending, setSending] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.04, duration: 1800, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 1800, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  useEffect(() => {
    if (!user) {
      setMessages([]);
      setHistory([]);
      setConversationId(null);
      setDraft('');
      setOpen(false);
    }
  }, [user]);

  const loadMeta = async () => {
    try {
      const [st, qt, hist] = await Promise.all([
        apiFetch<{ data: { mode: 'live' | 'unconfigured' } }>('/ai/dalle/status'),
        apiFetch<{ data: { usedToday: number; dailyLimit: number } }>('/ai/dalle/quota'),
        apiFetch<{ data: ConvSummary[] }>('/ai/dalle/conversations'),
      ]);
      setAiMode(st.data.mode);
      setQuota(qt.data);
      setHistory(hist.data);
    } catch {
      // Keep UI usable even if status lookup fails
    }
  };

  const handleOpen = () => {
    setOpen(true);
    void loadMeta();
  };

  const loadConversation = async (id: string) => {
    try {
      const res = await apiFetch<{ data: { id: string; messages: ChatMsg[] } }>(
        `/ai/dalle/conversations/${id}`,
      );
      setConversationId(res.data.id);
      setMessages(res.data.messages);
      setShowHistory(false);
    } catch {
      // Ignore load error cleanly
    }
  };

  const deleteConversation = async (id: string) => {
    try {
      await apiFetch(`/ai/dalle/conversations/${id}`, { method: 'DELETE' });
      setHistory((prev) => prev.filter((c) => c.id !== id));
      if (conversationId === id) {
        setConversationId(null);
        setMessages([]);
      }
    } catch {
      // Keep UI responsive cleanly
    }
  };

  const sendPrompt = async (promptText?: string) => {
    const text = (promptText ?? draft).trim();
    if (!text || sending) return;
    setDraft('');
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', content: text }]);
    const controller = new AbortController();
    abortRef.current = controller;
    setSending(true);
    try {
      const res = await apiFetch<{
        data: { conversationId: string; message: ChatMsg; remainingToday: number };
      }>('/ai/dalle/ask', {
        method: 'POST',
        signal: controller.signal,
        body: JSON.stringify({
          ...(conversationId ? { conversationId } : {}),
          prompt: text,
          language: locale,
        }),
      });
      setConversationId(res.data.conversationId);
      setMessages((prev) => [...prev, res.data.message]);
      setQuota((q) => (q ? { ...q, usedToday: Math.max(0, q.dailyLimit - res.data.remainingToday) } : q));
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setMessages((prev) => [
          ...prev,
          { id: `c_${Date.now()}`, role: 'system', content: 'Request cancelled.' },
        ]);
        return;
      }
      const msg =
        err instanceof MobileApiError && err.status === 503
          ? t.dalle.unconfiguredNotice
          : err instanceof MobileApiError
            ? err.message
            : 'Unable to reach Zora AI right now.';
      setMessages((prev) => [
        ...prev,
        { id: `e_${Date.now()}`, role: 'system', content: msg, isError: true },
      ]);
    } finally {
      abortRef.current = null;
      setSending(false);
    }
  };

  const cancelPrompt = () => {
    abortRef.current?.abort();
  };

  useEffect(() => {
    if (open) void loadMeta();
  }, [open]);

  if (!user) return null;

  return (
    <>
      {!hideFab && (
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.fabWrap,
          { bottom: bottomOffset, transform: [{ scale: pulse }] },
        ]}
      >
        <Pressable
          accessibilityLabel="Open Zora AI Assistant"
          accessibilityRole="button"
          onPress={handleOpen}
          style={[
            styles.fab,
            {
              backgroundColor: isDark ? '#FFFFFF' : '#0A0A0A',
              borderColor: isDark ? '#262626' : '#FFFFFF',
            },
          ]}
        >
          <Ionicons name="sparkles" size={15} color={isDark ? '#0A0A0A' : '#FFFFFF'} />
          <Text style={[styles.fabLabel, { color: isDark ? '#0A0A0A' : '#FFFFFF' }]}>
            {t.dalle.shortName}
          </Text>
        </Pressable>
      </Animated.View>
      )}

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={[styles.modalRoot, { backgroundColor: tokens.canvas }]}>
          <View style={[styles.header, { borderBottomColor: tokens.divider, backgroundColor: tokens.surface }]}>
            <Pressable
              accessibilityLabel="Close Zora AI"
              onPress={() => setOpen(false)}
              style={styles.iconBtn}
            >
              <Ionicons name="arrow-back" size={22} color={tokens.textPrimary} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: tokens.textPrimary }]}>{t.dalle.title}</Text>
              <View style={styles.metaRow}>
                <Text style={{ color: tokens.textSecondary, fontSize: 11, fontWeight: '500' }}>
                  {quota ? `${quota.usedToday}/${quota.dailyLimit} today` : t.dalle.subtitle}
                </Text>
                {aiMode === 'unconfigured' && (
                  <View style={[styles.statusBadge, { backgroundColor: tokens.elevated, borderColor: tokens.divider }]}>
                    <Text style={{ color: tokens.textSecondary, fontSize: 10, fontWeight: '600' }}>
                      Offline in UAT
                    </Text>
                  </View>
                )}
              </View>
            </View>
            <Pressable
              accessibilityLabel="New chat"
              onPress={() => {
                setConversationId(null);
                setMessages([]);
                setShowHistory(false);
              }}
              style={styles.iconBtn}
            >
              <Ionicons name="create-outline" size={21} color={tokens.textPrimary} />
            </Pressable>
            <Pressable
              accessibilityLabel="Conversation history"
              onPress={() => setShowHistory((v) => !v)}
              style={styles.iconBtn}
            >
              <Ionicons name="time-outline" size={21} color={tokens.textPrimary} />
            </Pressable>
          </View>

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            {showHistory ? (
              <ScrollView contentContainerStyle={styles.chatScroll}>
                <Text style={{ color: tokens.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: 4 }}>
                  HISTORY
                </Text>
                {history.length === 0 ? (
                  <Text style={{ color: tokens.textSecondary, fontSize: 14 }}>
                    No saved Zora conversations yet.
                  </Text>
                ) : (
                  history.map((c) => (
                    <View
                      key={c.id}
                      style={[
                        styles.historyRow,
                        { backgroundColor: tokens.elevated, borderColor: tokens.divider, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
                      ]}
                    >
                      <Pressable onPress={() => void loadConversation(c.id)} style={{ flex: 1 }}>
                        <Text style={{ color: tokens.textPrimary, fontWeight: '600', fontSize: 14 }}>{c.title}</Text>
                        <Text style={{ color: tokens.textSecondary, fontSize: 11 }}>
                          {new Date(c.createdAt).toLocaleDateString()}
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityLabel={`Delete ${c.title}`}
                        onPress={() => void deleteConversation(c.id)}
                        hitSlop={10}
                      >
                        <Ionicons name="trash-outline" size={18} color={tokens.textSecondary} />
                      </Pressable>
                    </View>
                  ))
                )}
              </ScrollView>
            ) : (
              <ScrollView contentContainerStyle={styles.chatScroll}>
                {messages.length === 0 && (
                  <View style={[styles.assistantCard, { backgroundColor: tokens.elevated, borderColor: tokens.divider }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                      <Ionicons name="sparkles" size={14} color={tokens.textPrimary} />
                      <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 13 }}>
                        Zora AI
                      </Text>
                    </View>
                    <Text style={{ color: tokens.textPrimary, fontSize: 14, lineHeight: 20 }}>
                      {aiMode === 'live'
                        ? 'Ask Zora for post captions, summaries, or quiz help across Zoomlefly.'
                        : t.dalle.unconfiguredNotice}
                    </Text>
                  </View>
                )}

                {messages.map((m) =>
                  m.role === 'user' ? (
                    <View
                      key={m.id}
                      style={[
                        styles.userBubble,
                        { backgroundColor: tokens.primary },
                      ]}
                    >
                      <Text style={{ color: tokens.onPrimary, fontSize: 14, lineHeight: 20 }}>
                        {m.content}
                      </Text>
                    </View>
                  ) : (
                    <View
                      key={m.id}
                      style={[
                        styles.assistantCard,
                        {
                          backgroundColor: tokens.elevated,
                          borderColor: m.isError ? tokens.danger : tokens.divider,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: m.isError ? tokens.danger : tokens.textPrimary,
                          fontWeight: '700',
                          fontSize: 11,
                          marginBottom: 4,
                        }}
                      >
                        {m.isError ? 'Zora · Notice' : 'Zora'}
                      </Text>
                      <Text style={{ color: tokens.textPrimary, fontSize: 14, lineHeight: 20 }}>
                        {m.content}
                      </Text>
                    </View>
                  ),
                )}

                {sending && (
                  <View style={[styles.assistantCard, { backgroundColor: tokens.elevated, borderColor: tokens.divider, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <ActivityIndicator color={tokens.textPrimary} />
                      <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>Thinking…</Text>
                    </View>
                    <Pressable accessibilityLabel="Cancel request" onPress={cancelPrompt} style={{ paddingHorizontal: 10, paddingVertical: 4 }}>
                      <Text style={{ color: tokens.danger, fontSize: 12, fontWeight: '700' }}>Stop</Text>
                    </Pressable>
                  </View>
                )}
              </ScrollView>
            )}

            <View style={[styles.footer, { backgroundColor: tokens.surface, borderTopColor: tokens.divider }]}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {[t.dalle.suggestion1, t.dalle.suggestion2, t.dalle.suggestion3].map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => void sendPrompt(s)}
                    style={[styles.chip, { backgroundColor: tokens.elevated, borderColor: tokens.divider }]}
                  >
                    <Text style={{ color: tokens.textPrimary, fontSize: 12, fontWeight: '600' }}>{s}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={styles.inputRow}>
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  placeholder={t.dalle.placeholder}
                  placeholderTextColor={tokens.textSecondary}
                  style={[
                    styles.input,
                    { backgroundColor: tokens.elevated, color: tokens.textPrimary, borderColor: tokens.divider },
                  ]}
                  onSubmitEditing={() => void sendPrompt()}
                />
                <Pressable
                  accessibilityLabel="Send prompt"
                  disabled={sending || !draft.trim()}
                  onPress={() => void sendPrompt()}
                  style={[
                    styles.sendBtn,
                    { backgroundColor: tokens.primary, opacity: sending || !draft.trim() ? 0.45 : 1 },
                  ]}
                >
                  <Ionicons name="arrow-up" size={20} color={tokens.onPrimary} />
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fabWrap: { position: 'absolute', right: 12, zIndex: 99 },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  fabLabel: { fontWeight: '800', fontSize: 13, letterSpacing: -0.2 },
  modalRoot: { flex: 1 },
  header: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '800', letterSpacing: -0.3 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  statusBadge: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, borderWidth: StyleSheet.hairlineWidth },
  chatScroll: { padding: 12, gap: 8 },
  userBubble: { alignSelf: 'flex-end', maxWidth: '82%', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 16 },
  assistantCard: { padding: 12, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth },
  historyRow: { padding: 12, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, gap: 2 },
  footer: { padding: 10, borderTopWidth: StyleSheet.hairlineWidth },
  chips: { gap: 6, paddingBottom: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: { flex: 1, minHeight: 42, borderRadius: 21, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, fontSize: 14 },
  sendBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
