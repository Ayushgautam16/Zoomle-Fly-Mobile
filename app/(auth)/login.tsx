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

  const onDemoEnter = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{
        data: {
          accessToken: string;
          refreshToken: string;
          user: { id: string; handle: string; displayName: string; avatarUrl?: string | null; preferredLanguage: SupportedLocale };
        };
      }>('/auth/demo-session', { method: 'POST' });
      await saveAuthTokens(res.data.accessToken, res.data.refreshToken);
      setUser(res.data.user);
      setLocale(res.data.user.preferredLanguage);
      router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Demo login unavailable');
    } finally {
      setLoading(false);
    }
  };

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
          user: { id: string; handle: string; displayName: string; avatarUrl?: string | null; preferredLanguage: SupportedLocale };
        };
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          deviceName: 'Zoomlefly Mobile',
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
        <View style={{ alignItems: 'center', marginBottom: 18 }}>
          <ZoomleLogo size={42} />
        </View>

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
          style={[styles.input, { backgroundColor: tokens.elevated, color: tokens.textPrimary, borderColor: tokens.divider }]}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder={t.auth.passwordPlaceholder}
          placeholderTextColor={tokens.textSecondary}
          secureTextEntry
          style={[styles.input, { backgroundColor: tokens.elevated, color: tokens.textPrimary, borderColor: tokens.divider }]}
        />

        <Pressable disabled={loading} onPress={() => void onSubmit()} style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}>
          {loading ? <ActivityIndicator color={tokens.onPrimary} /> : <Text style={[styles.primaryBtnText, { color: tokens.onPrimary }]}>{t.auth.signIn}</Text>}
        </Pressable>

        {(__DEV__ || process.env.EXPO_PUBLIC_DEMO_AUTO_LOGIN === 'true') && (
          <Pressable disabled={loading} onPress={() => void onDemoEnter()} style={[styles.demoBtn, { borderColor: tokens.divider, backgroundColor: tokens.surface }]}>
            <Text style={{ color: tokens.textPrimary, fontSize: 14, fontWeight: '700' }}>{t.auth.demoContinue}</Text>
          </Pressable>
        )}

        <Pressable onPress={() => router.push('/(auth)/register')} style={styles.linkBtn}>
          <Text style={{ color: tokens.textSecondary, fontSize: 13, fontWeight: '600' }}>{t.auth.newHere}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', padding: 20, gap: 10 },
  error: { fontSize: 13, textAlign: 'center', marginBottom: 4 },
  input: { height: 46, borderRadius: 10, borderWidth: 0.75, paddingHorizontal: 14, fontSize: 14 },
  primaryBtn: { height: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryBtnText: { fontSize: 14, fontWeight: '700' },
  demoBtn: { height: 44, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  linkBtn: { paddingVertical: 10, alignItems: 'center' },
});
