import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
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

export default function RegisterScreen() {
  const { tokens } = useThemeTokens();
  const locale = usePreferencesStore((s) => s.locale);
  const setUser = useAuthStore((s) => s.setUser);
  const t = MOBILE_STRINGS[locale];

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
        data: {
          accessToken: string;
          refreshToken: string;
          user: { id: string; handle: string; displayName: string; preferredLanguage: SupportedLocale };
        };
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
      setUser(res.data.user);
      router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof MobileApiError ? err.message : 'Unable to register');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={{ alignItems: 'center', marginBottom: 8 }}>
          <ZoomleLogo size={32} />
        </View>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>{t.auth.signUp}</Text>
        {error && (
          <Text style={[styles.error, { color: tokens.danger }]} accessibilityRole="alert">
            {error}
          </Text>
        )}

        <TextInput value={displayName} onChangeText={setDisplayName} placeholder={t.auth.displayNamePlaceholder} placeholderTextColor={tokens.textSecondary} style={[styles.input, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]} />
        <TextInput value={handle} onChangeText={setHandle} placeholder={t.auth.handlePlaceholder} placeholderTextColor={tokens.textSecondary} autoCapitalize="none" style={[styles.input, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]} />
        <TextInput value={email} onChangeText={setEmail} placeholder={t.auth.emailPlaceholder} placeholderTextColor={tokens.textSecondary} autoCapitalize="none" keyboardType="email-address" style={[styles.input, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]} />
        <TextInput value={password} onChangeText={setPassword} placeholder={t.auth.passwordPlaceholder} placeholderTextColor={tokens.textSecondary} secureTextEntry style={[styles.input, { backgroundColor: tokens.surface, color: tokens.textPrimary, borderColor: tokens.divider }]} />

        <Pressable disabled={loading} onPress={() => void onSubmit()} style={[styles.primaryBtn, { backgroundColor: tokens.primary }]}>
          {loading ? <ActivityIndicator color={tokens.onPrimary} /> : <Text style={[styles.primaryBtnText, { color: tokens.onPrimary }]}>{t.auth.signUp}</Text>}
        </Pressable>

        <Pressable onPress={() => router.back()} style={styles.linkBtn}>
          <Text style={{ color: tokens.textSecondary, fontSize: 13, fontWeight: '600' }}>{t.auth.haveAccount}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 4, textAlign: 'center' },
  error: { fontSize: 13, textAlign: 'center' },
  input: { minHeight: 48, borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, fontSize: 15 },
  primaryBtn: { minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  primaryBtnText: { fontSize: 14, fontWeight: '700' },
  linkBtn: { paddingVertical: 12, alignItems: 'center' },
});
