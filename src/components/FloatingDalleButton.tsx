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
 * Persistent Dalle AI Assistant FAB & Chat Modal (BUG-004 / Section 27 / Stitch AI01).
 * - Mounted once at the authenticated shell level.
 * - Zero background LLM requests triggered by visibility.
 * - Displays honest provider-unconfigured notice when live API key is absent (zero fabricated AI answers).
 */
export function FloatingDalleButton({ bottomOffset = 78 }: { bottomOffset?: number }) {
  const user = useAuthStore((s) => s.user);
  const { tokens, isDark } = useThemeTokens();
  const locale = usePreferencesStore((s) => s.locale);
  const t = MOBILE_STRINGS[locale];

  const [open, setOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [draft, setDraft] = useState('');
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [history, setHistory] = useState<ConvSummary[]>([]);
  const [quota, setQuota] = useState<{ usedToday: number; dailyLimit: number } | null>(null);
  const [aiMode, setAiMode] = useState<'live' | 'unconfigured' | null>(null);
  const [sending, setSending] = useState(false);
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.07, duration: 1600, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 1600, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  // Clear private state when signed-out user changes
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

  const sendPrompt = async (promptText?: string) => {
    const text = (promptText ?? draft).trim();
    if (!text || sending) return;
    setDraft('');
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', content: text }]);
    setSending(true);
    try {
      const res = await apiFetch<{
        data: { conversationId: string; message: ChatMsg; remainingToday: number };
      }>('/ai/dalle/ask', {
        method: 'POST',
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
      const msg =
        err instanceof MobileApiError && err.status === 503
          ? t.dalle.unconfiguredNotice
          : err instanceof MobileApiError
            ? err.message
            : 'Unable to reach Dalle AI service right now.';
      setMessages((prev) => [
        ...prev,
        { id: `e_${Date.now()}`, role: 'system', content: msg, isError: true },
      ]);
    } finally {
      setSending(false);
    }
  };

  if (!user) return null;

  return (
    <>
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.fabWrap,
          { bottom: bottomOffset, transform: [{ scale: pulse }] },
        ]}
      >
        <Pressable
          accessibilityLabel="Open Dalle AI Assistant"
          accessibilityRole="button"
          onPress={handleOpen}
          style={[
            styles.fab,
            {
              backgroundColor: tokens.primary,
              shadowColor: tokens.primary,
              borderColor: isDark ? '#60A5FA' : '#93C5FD',
            },
          ]}
        >
          <Ionicons name="sparkles" size={20} color="#FFFFFF" />
          <Text style={styles.fabLabel}>Dalle</Text>
        </Pressable>
      </Animated.View>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={[styles.modalRoot, { backgroundColor: tokens.canvas }]}>
          <View style={[styles.header, { borderBottomColor: tokens.divider, backgroundColor: tokens.surface }]}>
            <Pressable
              accessibilityLabel="Close Dalle AI"
              onPress={() => setOpen(false)}
              style={styles.iconBtn}
            >
              <Ionicons name="arrow-back" size={22} color={tokens.textPrimary} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: tokens.textPrimary }]}>{t.dalle.title}</Text>
              <View style={styles.metaRow}>
                <View style={[styles.quotaPill, { backgroundColor: tokens.elevated, borderColor: tokens.divider }]}>
                  <Text style={{ color: tokens.textSecondary, fontSize: 11, fontWeight: '600' }}>
                    {quota ? `${quota.usedToday} / ${quota.dailyLimit} queries today` : t.dalle.subtitle}
                  </Text>
                </View>
                {aiMode === 'unconfigured' && (
                  <View style={[styles.quotaPill, { backgroundColor: isDark ? '#3F2D0A' : '#FEF3C7', borderColor: '#F59E0B' }]}>
                    <Text style={{ color: isDark ? '#FCD34D' : '#92400E', fontSize: 10, fontWeight: '600' }}>
                      Provider Unconfigured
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
              <Ionicons name="time-outline" size={22} color={tokens.textPrimary} />
            </Pressable>
          </View>

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            {showHistory ? (
              <ScrollView contentContainerStyle={styles.chatScroll}>
                <Text style={{ color: tokens.textSecondary, fontSize: 13, marginBottom: 8 }}>
                  Conversation History
                </Text>
                {history.length === 0 ? (
                  <Text style={{ color: tokens.textSecondary, fontSize: 14 }}>
                    No saved AI conversations yet.
                  </Text>
                ) : (
                  history.map((c) => (
                    <Pressable
                      key={c.id}
                      onPress={() => void loadConversation(c.id)}
                      style={[styles.historyRow, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}
                    >
                      <Text style={{ color: tokens.textPrimary, fontWeight: '600' }}>{c.title}</Text>
                      <Text style={{ color: tokens.textSecondary, fontSize: 11 }}>
                        {new Date(c.createdAt).toLocaleDateString()}
                      </Text>
                    </Pressable>
                  ))
                )}
              </ScrollView>
            ) : (
              <ScrollView contentContainerStyle={styles.chatScroll}>
                {messages.length === 0 && (
                  <View style={[styles.assistantCard, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
                    <Text style={{ color: tokens.primary, fontWeight: '700', fontSize: 13, marginBottom: 6 }}>
                      Dalle
                    </Text>
                    <Text style={{ color: tokens.textPrimary, fontSize: 15, lineHeight: 22 }}>
                      {aiMode === 'live'
                        ? 'Ask me anything about Zoomle Fly features, study summaries, or quiz preparation!'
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
                        { backgroundColor: isDark ? '#172554' : tokens.selectedSurface },
                      ]}
                    >
                      <Text style={{ color: isDark ? '#F7F9FC' : tokens.textPrimary, fontSize: 15, lineHeight: 21 }}>
                        {m.content}
                      </Text>
                    </View>
                  ) : (
                    <View
                      key={m.id}
                      style={[
                        styles.assistantCard,
                        {
                          backgroundColor: tokens.surface,
                          borderColor: m.isError ? tokens.danger : tokens.divider,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: m.isError ? tokens.danger : tokens.primary,
                          fontWeight: '700',
                          fontSize: 12,
                          marginBottom: 4,
                        }}
                      >
                        {m.isError ? 'Dalle · Notice' : 'Dalle'}
                      </Text>
                      <Text style={{ color: tokens.textPrimary, fontSize: 14, lineHeight: 21 }}>
                        {m.content}
                      </Text>
                    </View>
                  ),
                )}

                {sending && (
                  <View style={[styles.assistantCard, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
                    <ActivityIndicator color={tokens.primary} />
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
                    <Text style={{ color: tokens.textPrimary, fontSize: 12, fontWeight: '500' }}>{s}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Text style={{ color: tokens.textSecondary, fontSize: 11, marginBottom: 6 }}>
                {t.dalle.subtitle}
              </Text>
              <View style={styles.inputRow}>
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  placeholder={t.dalle.placeholder}
                  placeholderTextColor={tokens.textSecondary}
                  style={[
                    styles.input,
                    { backgroundColor: tokens.canvas, color: tokens.textPrimary, borderColor: tokens.divider },
                  ]}
                  onSubmitEditing={() => void sendPrompt()}
                />
                <Pressable
                  accessibilityLabel="Send prompt"
                  disabled={sending || !draft.trim()}
                  onPress={() => void sendPrompt()}
                  style={[
                    styles.sendBtn,
                    { backgroundColor: tokens.primary, opacity: sending || !draft.trim() ? 0.55 : 1 },
                  ]}
                >
                  <Ionicons name="send" size={18} color="#FFFFFF" />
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
  fabWrap: { position: 'absolute', right: 16, zIndex: 99 },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 24,
    borderWidth: 1,
    elevation: 6,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  fabLabel: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  modalRoot: { flex: 1 },
  header: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    gap: 4,
  },
  iconBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '700' },
  metaRow: { flexDirection: 'row', gap: 6, marginTop: 2, flexWrap: 'wrap' },
  quotaPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, borderWidth: 1 },
  chatScroll: { padding: 16, gap: 12 },
  userBubble: { alignSelf: 'flex-end', maxWidth: '84%', padding: 12, borderRadius: 14 },
  assistantCard: { padding: 14, borderRadius: 12, borderWidth: 1 },
  historyRow: { padding: 14, borderRadius: 10, borderWidth: 1, gap: 4 },
  footer: { padding: 12, borderTopWidth: 1 },
  chips: { gap: 8, paddingBottom: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, borderWidth: 1 },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: { flex: 1, minHeight: 46, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 14 },
  sendBtn: { width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
