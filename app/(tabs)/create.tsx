import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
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

type CreateMode = 'post' | 'story' | 'reel';
type UploadStage = 'idle' | 'reading' | 'uploading' | 'publishing' | 'error';

const MAX_REEL_BYTES = 10 * 1024 * 1024;

function ReelPreviewVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return <VideoView player={player} style={styles.reelPreview} contentFit="cover" nativeControls />;
}

async function readUriAsBase64(uri: string): Promise<{ base64: string; bytes: number }> {
  const res = await fetch(uri);
  const blob = await res.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read selected video'));
    reader.readAsDataURL(blob);
  });
  const comma = dataUrl.indexOf(',');
  const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  return { base64, bytes: blob.size };
}

export default function CreateTab() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const { tokens } = useThemeTokens();
  const [mode, setMode] = useState<CreateMode>(
    params.mode === 'reel' ? 'reel' : params.mode === 'story' ? 'story' : 'post',
  );
  const [body, setBody] = useState('');
  const [reelTitle, setReelTitle] = useState('');
  const [reelCategory, setReelCategory] = useState('lifestyle');
  const [threadExtra, setThreadExtra] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'followers' | 'private'>('public');

  const [pickedUri, setPickedUri] = useState<string | null>(null);
  const [pickedBase64, setPickedBase64] = useState<string | null>(null);
  const [pickedMime, setPickedMime] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [pickedVideoUri, setPickedVideoUri] = useState<string | null>(null);
  const [pickedVideoDuration, setPickedVideoDuration] = useState(15);

  const [stage, setStage] = useState<UploadStage>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (params.mode === 'reel' || params.mode === 'story' || params.mode === 'post') {
      setMode(params.mode);
    }
  }, [params.mode]);

  const busy = stage === 'reading' || stage === 'uploading' || stage === 'publishing';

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

  const pickVideo = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]) {
      setPickedVideoUri(res.assets[0].uri);
      const sec = Math.max(1, Math.round((res.assets[0].duration ?? 15000) / 1000));
      setPickedVideoDuration(Math.min(180, sec));
      setError(null);
      setStage('idle');
    }
  };

  const onPublish = async () => {
    setError(null);

    if (mode === 'reel') {
      if (!reelTitle.trim()) {
        setError('Add a title for your Reel.');
        return;
      }
      if (!pickedVideoUri) {
        setError('Pick a short MP4 video from your gallery.');
        return;
      }
      try {
        setStage('reading');
        const { base64, bytes } = await readUriAsBase64(pickedVideoUri);
        if (bytes > MAX_REEL_BYTES) {
          setStage('error');
          setError('Video exceeds 10 MB limit for direct upload. Trim or compress it and retry.');
          return;
        }
        setStage('uploading');
        const up = await apiFetch<{ data: { id: string } }>('/media/upload', {
          method: 'POST',
          body: JSON.stringify({
            filename: 'reel.mp4',
            contentType: 'video/mp4',
            dataBase64: base64,
            visibility: 'public',
          }),
        });
        setStage('publishing');
        await apiFetch('/videos', {
          method: 'POST',
          body: JSON.stringify({
            kind: 'reel',
            title: reelTitle.trim(),
            description: body.trim() || undefined,
            category: reelCategory,
            durationSeconds: pickedVideoDuration,
            mediaAssetId: up.data.id,
          }),
        });
        setReelTitle('');
        setBody('');
        setPickedVideoUri(null);
        setStage('idle');
        Alert.alert('Reel published!', 'Your Reel is now live in the Reels tab.');
        router.replace('/(tabs)/reels');
      } catch (err) {
        setStage('error');
        setError(err instanceof MobileApiError ? err.message : 'Reel upload failed. Tap Retry to try again.');
      }
      return;
    }

    if (!body.trim() && !pickedBase64) {
      setError('Write something or pick an image first.');
      return;
    }

    try {
      let mediaAssetId: string | undefined;
      if (pickedBase64) {
        setStage('uploading');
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

      setStage('publishing');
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
      setStage('idle');
      Alert.alert('Published!', mode === 'story' ? 'Your 24h story is live.' : 'Your post is live in the feed.');
      router.replace('/(tabs)');
    } catch (err) {
      setStage('error');
      setError(err instanceof MobileApiError ? err.message : 'Unable to publish. Tap Retry.');
    }
  };

  const stageLabel =
    stage === 'reading'
      ? 'Preparing video…'
      : stage === 'uploading'
        ? 'Uploading media…'
        : stage === 'publishing'
          ? 'Publishing…'
          : null;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Create</Text>
        <View style={styles.row}>
          {(['post', 'story', 'reel'] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => {
                setMode(m);
                setError(null);
                setStage('idle');
              }}
              style={[
                styles.chip,
                {
                  borderColor: mode === m ? tokens.primary : tokens.divider,
                  backgroundColor: mode === m ? tokens.selectedSurface : tokens.surface,
                },
              ]}
            >
              <Text style={{ color: mode === m ? tokens.textPrimary : tokens.textSecondary, fontWeight: '700', fontSize: 13 }}>
                {m === 'post' ? 'Post / Thread' : m === 'story' ? '24h Story' : 'Short Reel'}
              </Text>
            </Pressable>
          ))}
        </View>

        {error && (
          <View style={[styles.errorBox, { borderColor: tokens.danger }]}>
            <Text style={{ color: tokens.danger, fontSize: 13, flex: 1 }}>{error}</Text>
            {stage === 'error' && (
              <Pressable onPress={() => void onPublish()} style={{ paddingHorizontal: 8 }}>
                <Text style={{ color: tokens.danger, fontWeight: '700', fontSize: 12 }}>Retry</Text>
              </Pressable>
            )}
          </View>
        )}

        {stageLabel && (
          <View style={[styles.statusBox, { backgroundColor: tokens.elevated, borderColor: tokens.divider }]}>
            <ActivityIndicator size="small" color={tokens.textPrimary} />
            <Text style={{ color: tokens.textPrimary, fontSize: 13, fontWeight: '600' }}>{stageLabel}</Text>
          </View>
        )}

        {mode === 'reel' ? (
          <>
            <TextInput
              value={reelTitle}
              onChangeText={setReelTitle}
              placeholder="Reel title (e.g. Golden Hour Walk)"
              placeholderTextColor={tokens.textSecondary}
              maxLength={160}
              style={[styles.input, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]}
            />
            <TextInput
              value={body}
              onChangeText={setBody}
              placeholder="Short description / #hashtags (optional)"
              placeholderTextColor={tokens.textSecondary}
              multiline
              style={[styles.textarea, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]}
            />
            <View style={styles.row}>
              {['lifestyle', 'travel', 'food', 'tech', 'music'].map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setReelCategory(cat)}
                  style={[
                    styles.chip,
                    {
                      borderColor: reelCategory === cat ? tokens.primary : tokens.divider,
                      backgroundColor: reelCategory === cat ? tokens.selectedSurface : tokens.surface,
                    },
                  ]}
                >
                  <Text style={{ color: reelCategory === cat ? tokens.textPrimary : tokens.textSecondary, fontWeight: '600', fontSize: 12 }}>
                    {cat}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => void pickVideo()} style={[styles.mediaBtn, { borderColor: tokens.divider, backgroundColor: tokens.surface }]}>
              <Ionicons name="videocam-outline" size={20} color={tokens.textPrimary} />
              <Text style={{ color: tokens.textPrimary, fontWeight: '600' }}>
                {pickedVideoUri ? `Change MP4 (${pickedVideoDuration}s)` : 'Pick short MP4 video (max 10 MB)'}
              </Text>
            </Pressable>
            {pickedVideoUri && <ReelPreviewVideo uri={pickedVideoUri} />}
          </>
        ) : (
          <>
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
          </>
        )}

        <Pressable disabled={busy} onPress={() => void onPublish()} style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}>
          {busy ? (
            <ActivityIndicator color={tokens.onPrimary} />
          ) : (
            <Text style={{ color: tokens.onPrimary, fontWeight: '700', fontSize: 14 }}>
              {mode === 'reel' ? 'Publish Reel' : mode === 'story' ? 'Share Story' : 'Share'}
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 12, gap: 10 },
  title: { fontSize: 22, fontWeight: '700' },
  textarea: { minHeight: 110, borderRadius: 10, borderWidth: 1, padding: 12, fontSize: 15, textAlignVertical: 'top' },
  input: { minHeight: 46, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, fontSize: 14 },
  mediaBtn: { minHeight: 46, borderRadius: 10, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  preview: { width: '100%', height: 220, borderRadius: 10 },
  reelPreview: { width: '100%', height: 320, borderRadius: 10, backgroundColor: '#000000' },
  errorBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  statusBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 0.75, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { minHeight: 38, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, justifyContent: 'center' },
  primaryBtn: { minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
