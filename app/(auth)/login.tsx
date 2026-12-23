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
import { saveAuthTokens } from '../../src/security/secureStorage';
import { apiFetch, MobileApiError } from '../../src/services/apiClient';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

export default function LoginScreen() {
  const systemScheme = useColorScheme();
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const tokens =
    themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark')
      ? DARK_THEME
      : LIGHT_THEME;

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    setError(null);
    if (!identifier.trim() || !password) {
      setError('Please enter your email/handle and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{
        data: { accessToken: string; refreshToken: string };
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          deviceName: 'Zoomle Fly Mobile',
        }),
      });
      await saveAuthTokens(res.data.accessToken, res.data.refreshToken);
      router.replace('/(tabs)/profile');
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Unable to reach server');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={styles.container}>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Sign in to Zoomle Fly</Text>
        <Text style={[styles.subtitle, { color: tokens.textSecondary }]}>
          Tokens stored in native SecureStore
        </Text>

        {error && (
          <Text style={[styles.error, { color: '#DC2626' }]} accessibilityRole="alert">
            {error}
          </Text>
        )}

        <TextInput
          value={identifier}
          onChangeText={setIdentifier}
          placeholder="Email, phone, or handle"
          placeholderTextColor={tokens.textSecondary}
          autoCapitalize="none"
          style={[
            styles.input,
            { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider },
          ]}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor={tokens.textSecondary}
          secureTextEntry
          style={[
            styles.input,
            { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider },
          ]}
        />

        <Pressable
          disabled={loading}
          onPress={() => void onSubmit()}
          style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>Sign In</Text>
          )}
        </Pressable>

        <Pressable onPress={() => router.push('/(auth)/register')} style={styles.linkBtn}>
          <Text style={{ color: tokens.primary, fontSize: 14, fontWeight: '500' }}>
            New here? Create an account
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontSize: 22, fontWeight: '700' },
  subtitle: { fontSize: 13, marginBottom: 8 },
  error: { fontSize: 13 },
  input: { minHeight: 48, borderRadius: 8, borderWidth: 1, paddingHorizontal: 14, fontSize: 15 },
  primaryBtn: { minHeight: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  linkBtn: { paddingVertical: 12, alignItems: 'center' },
});
