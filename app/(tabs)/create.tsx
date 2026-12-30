import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../../src/hooks/useThemeTokens';
import { apiFetch, MobileApiError } from '../../src/services/apiClient';

export default function CreateTab() {
  const { tokens } = useThemeTokens();
  const [mode, setMode] = useState<'post' | 'story'>('post');
  const [body, setBody] = useState('');
  const [threadExtra, setThreadExtra] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'followers' | 'private'>('public');
  const [pickedUri, setPickedUri] = useState<string | null>(null);
  const [pickedBase64, setPickedBase64] = useState<string | null>(null);
  const [pickedMime, setPickedMime] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      base64: true,
    });
    if (!res.canceled && res.assets[0]) {
      setPickedUri(res.assets[0].uri);
      setPickedBase64(res.assets[0].base64 ?? null);
      setPickedMime(res.assets[0].mimeType === 'image/png' ? 'image/png' : 'image/jpeg');
    }
  };

  const onPublish = async () => {
    setError(null);
    if (!body.trim() && !pickedBase64) {
      setError('Write something or pick an image first.');
      return;
    }
    setLoading(true);
    try {
      let mediaAssetId: string | undefined;
      if (pickedBase64) {
        const up = await apiFetch<{ data: { id: string } }>('/media/upload', {
          method: 'POST',
          body: JSON.stringify({
            filename: `upload.${pickedMime === 'image/png' ? 'png' : 'jpg'}`,
            contentType: pickedMime,
            dataBase64: pickedBase64,
            visibility: 'public',
          }),
        });
        mediaAssetId = up.data.id;
      }

      if (mode === 'story') {
        await apiFetch('/stories', {
          method: 'POST',
          body: JSON.stringify({
            ...(body.trim() ? { caption: body.trim() } : {}),
            ...(mediaAssetId ? { mediaAssetId } : {}),
            visibility: visibility === 'private' ? 'followers' : visibility,
          }),
        });
      } else {
        const isThread = Boolean(threadExtra.trim());
        await apiFetch('/posts', {
          method: 'POST',
          body: JSON.stringify({
            contentType: isThread ? 'thread' : mediaAssetId ? 'image' : 'text',
            body: body.trim() || 'Shared a photo',
            visibility,
            mediaAssetIds: mediaAssetId ? [mediaAssetId] : [],
            ...(isThread ? { threadItems: [threadExtra.trim()] } : {}),
          }),
        });
      }
      setBody('');
      setThreadExtra('');
      setPickedUri(null);
      setPickedBase64(null);
      Alert.alert('Published!', mode === 'story' ? 'Your 24h story is live.' : 'Your post is live in the feed.');
      router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Unable to publish');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Create</Text>
        <View style={styles.row}>
          {(['post', 'story'] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => setMode(m)}
              style={[
                styles.chip,
                {
                  borderColor: mode === m ? tokens.primary : tokens.divider,
                  backgroundColor: mode === m ? tokens.selectedSurface : tokens.surface,
                },
              ]}
            >
              <Text style={{ color: mode === m ? tokens.textPrimary : tokens.textSecondary, fontWeight: '700', fontSize: 13 }}>
                {m === 'post' ? 'Post / Thread' : '24h Story'}
              </Text>
            </Pressable>
          ))}
        </View>

        {error && <Text style={{ color: tokens.danger, fontSize: 13 }}>{error}</Text>}

        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder={mode === 'story' ? 'Add a story caption…' : "What's happening? Add #hashtags…"}
          placeholderTextColor={tokens.textSecondary}
          multiline
          style={[styles.textarea, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]}
        />

        {mode === 'post' && (
          <TextInput
            value={threadExtra}
            onChangeText={setThreadExtra}
            placeholder="Optional second post to create a Thread"
            placeholderTextColor={tokens.textSecondary}
            style={[styles.input, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]}
          />
        )}

        <Pressable onPress={() => void pickImage()} style={[styles.mediaBtn, { borderColor: tokens.divider, backgroundColor: tokens.surface }]}>
          <Ionicons name="image-outline" size={20} color={tokens.textPrimary} />
          <Text style={{ color: tokens.textPrimary, fontWeight: '600' }}>
            {pickedUri ? 'Change selected photo' : 'Attach photo from gallery'}
          </Text>
        </Pressable>

        {pickedUri && <Image source={{ uri: pickedUri }} style={styles.preview} contentFit="cover" />}

        <View style={styles.row}>
          {(['public', 'followers', 'private'] as const).map((v) => (
            <Pressable
              key={v}
              onPress={() => setVisibility(v)}
              style={[
                styles.chip,
                {
                  borderColor: visibility === v ? tokens.primary : tokens.divider,
                  backgroundColor: visibility === v ? tokens.selectedSurface : tokens.surface,
                },
              ]}
            >
              <Text style={{ color: visibility === v ? tokens.textPrimary : tokens.textSecondary, fontWeight: '700', fontSize: 12 }}>
                {v.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable disabled={loading} onPress={() => void onPublish()} style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}>
          {loading ? <ActivityIndicator color={tokens.onPrimary} /> : <Text style={{ color: tokens.onPrimary, fontWeight: '700', fontSize: 14 }}>Share</Text>}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  contentContainerStyle: undefined,
  container: { padding: 12, gap: 10 },
  title: { fontSize: 22, fontWeight: '700' },
  textarea: { minHeight: 110, borderRadius: 10, borderWidth: 1, padding: 12, fontSize: 15, textAlignVertical: 'top' },
  input: { minHeight: 46, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
  mediaBtn: { minHeight: 46, borderRadius: 10, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  preview: { width: '100%', height: 220, borderRadius: 10 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { minHeight: 38, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, justifyContent: 'center' },
  primaryBtn: { minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
