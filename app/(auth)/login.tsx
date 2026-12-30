import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ZoomleLogo } from '../../src/components/ZoomleLogo';
import { useThemeTokens } from '../../src/hooks/useThemeTokens';
import { MOBILE_STRINGS, type SupportedLocale } from '../../src/localization';
import { saveAuthTokens } from '../../src/security/secureStorage';
import { apiFetch, MobileApiError } from '../../src/services/apiClient';
import { useAuthStore } from '../../src/store/useAuthStore';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

export default function LoginScreen() {
  const { tokens } = useThemeTokens();
  const locale = usePreferencesStore((s) => s.locale);
  const setLocale = usePreferencesStore((s) => s.setLocale);
  const setUser = useAuthStore((s) => s.setUser);
  const t = MOBILE_STRINGS[locale];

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
        data: {
          accessToken: string;
          refreshToken: string;
          user: { id: string; handle: string; displayName: string; preferredLanguage: SupportedLocale };
        };
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          deviceName: 'Zoomle Fly Mobile',
        }),
      });
      await saveAuthTokens(res.data.accessToken, res.data.refreshToken);
      setUser(res.data.user);
      setLocale(res.data.user.preferredLanguage);
      router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Unable to reach server');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={styles.container}>
        <View style={{ alignItems: 'center', marginBottom: 12 }}>
          <ZoomleLogo size={34} />
        </View>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>{t.auth.signIn}</Text>
        <Text style={[styles.subtitle, { color: tokens.textSecondary }]}>
          Connect with communities, video, learning, and Dalle AI across India & Nepal.
        </Text>

        {error && (
          <Text style={[styles.error, { color: tokens.danger }]} accessibilityRole="alert">
            {error}
          </Text>
        )}

        <TextInput
          value={identifier}
          onChangeText={setIdentifier}
          placeholder={t.auth.identifierPlaceholder}
          placeholderTextColor={tokens.textSecondary}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          keyboardType="email-address"
          textContentType="username"
          autoComplete="email"
          style={[styles.input, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder={t.auth.passwordPlaceholder}
          placeholderTextColor={tokens.textSecondary}
          secureTextEntry
          style={[styles.input, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]}
        />

        <Pressable disabled={loading} onPress={() => void onSubmit()} style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}>
          {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryBtnText}>{t.auth.signIn}</Text>}
        </Pressable>

        <Pressable onPress={() => router.push('/(auth)/register')} style={styles.linkBtn}>
          <Text style={{ color: tokens.primary, fontSize: 14, fontWeight: '600' }}>{t.auth.newHere}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontSize: 24, fontWeight: '700', textAlign: 'center' },
  subtitle: { fontSize: 13, marginBottom: 8, textAlign: 'center', lineHeight: 19 },
  error: { fontSize: 13, textAlign: 'center' },
  input: { minHeight: 48, borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, fontSize: 15 },
  primaryBtn: { minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  linkBtn: { paddingVertical: 12, alignItems: 'center' },
});
