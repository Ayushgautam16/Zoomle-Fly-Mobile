import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DARK_THEME, LIGHT_THEME } from '../../src/config/theme';
import { saveAuthTokens } from '../../src/security/secureStorage';
import { apiFetch, MobileApiError } from '../../src/services/apiClient';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

export default function RegisterScreen() {
  const systemScheme = useColorScheme();
  const { themeMode, locale } = usePreferencesStore();
  const tokens =
    themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark')
      ? DARK_THEME
      : LIGHT_THEME;

  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    setError(null);
    if (!displayName.trim() || !handle.trim() || !email.trim() || password.length < 8) {
      setError('Fill all fields (password min 8 chars with letter and number).');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{
        data: { accessToken: string; refreshToken: string };
      }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          displayName: displayName.trim(),
          handle: handle.trim(),
          email: email.trim(),
          password,
          language: locale,
        }),
      });
      await saveAuthTokens(res.data.accessToken, res.data.refreshToken);
      router.replace('/(tabs)/profile');
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Unable to register');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Create Account</Text>
        {error && (
          <Text style={[styles.error, { color: '#DC2626' }]} accessibilityRole="alert">
            {error}
          </Text>
        )}

        <TextInput
          value={displayName}
          onChangeText={setDisplayName}
          placeholder="Display name"
          placeholderTextColor={tokens.textSecondary}
          style={[styles.input, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]}
        />
        <TextInput
          value={handle}
          onChangeText={setHandle}
          placeholder="Username handle (letters, numbers, _)"
          placeholderTextColor={tokens.textSecondary}
          autoCapitalize="none"
          style={[styles.input, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]}
        />
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="Email address"
          placeholderTextColor={tokens.textSecondary}
          autoCapitalize="none"
          keyboardType="email-address"
          style={[styles.input, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Password (min 8 chars)"
          placeholderTextColor={tokens.textSecondary}
          secureTextEntry
          style={[styles.input, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]}
        />

        <Pressable
          disabled={loading}
          onPress={() => void onSubmit()}
          style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>Create Account</Text>
          )}
        </Pressable>

        <Pressable onPress={() => router.back()} style={styles.linkBtn}>
          <Text style={{ color: tokens.primary, fontSize: 14, fontWeight: '500' }}>
            Already have an account? Sign in
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 4 },
  error: { fontSize: 13 },
  input: { minHeight: 48, borderRadius: 8, borderWidth: 1, paddingHorizontal: 14, fontSize: 15 },
  primaryBtn: { minHeight: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
  linkBtn: { paddingVertical: 12, alignItems: 'center' },
});
