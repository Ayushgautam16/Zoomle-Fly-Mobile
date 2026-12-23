import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DARK_THEME, LIGHT_THEME } from '../../src/config/theme';
import { apiFetch, MobileApiError } from '../../src/services/apiClient';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

export default function CreateTab() {
  const systemScheme = useColorScheme();
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const tokens =
    themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark')
      ? DARK_THEME
      : LIGHT_THEME;

  const [body, setBody] = useState('');
  const [threadExtra, setThreadExtra] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'followers' | 'private'>('public');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onPublish = async () => {
    setError(null);
    if (!body.trim()) {
      setError('Post body cannot be empty.');
      return;
    }
    setLoading(true);
    try {
      const isThread = Boolean(threadExtra.trim());
      await apiFetch('/posts', {
        method: 'POST',
        body: JSON.stringify({
          contentType: isThread ? 'thread' : 'text',
          body: body.trim(),
          visibility,
          ...(isThread ? { threadItems: [threadExtra.trim()] } : {}),
        }),
      });
      setBody('');
      setThreadExtra('');
      router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Unable to publish post');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={styles.container}>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Create Post / Thread</Text>
        {error && <Text style={{ color: '#DC2626', fontSize: 13 }}>{error}</Text>}

        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder="What's happening? Add #hashtags..."
          placeholderTextColor={tokens.textSecondary}
          multiline
          style={[
            styles.textarea,
            { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider },
          ]}
        />

        <TextInput
          value={threadExtra}
          onChangeText={setThreadExtra}
          placeholder="Optional second post to create a Thread"
          placeholderTextColor={tokens.textSecondary}
          style={[
            styles.input,
            { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider },
          ]}
        />

        <View style={styles.row}>
          {(['public', 'followers', 'private'] as const).map((v) => (
            <Pressable
              key={v}
              onPress={() => setVisibility(v)}
              style={[
                styles.chip,
                {
                  borderColor: tokens.divider,
                  backgroundColor: visibility === v ? tokens.selectedSurface : tokens.surface,
                },
              ]}
            >
              <Text style={{ color: visibility === v ? tokens.primary : tokens.textSecondary, fontWeight: '600' }}>
                {v.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          disabled={loading}
          onPress={() => void onPublish()}
          style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 15 }}>Publish</Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 16, gap: 12 },
  title: { fontSize: 20, fontWeight: '700', marginBottom: 4 },
  textarea: { minHeight: 120, borderRadius: 8, borderWidth: 1, padding: 12, fontSize: 15, textAlignVertical: 'top' },
  input: { minHeight: 46, borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
  row: { flexDirection: 'row', gap: 8 },
  chip: { minHeight: 38, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, justifyContent: 'center' },
  primaryBtn: { minHeight: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
});
