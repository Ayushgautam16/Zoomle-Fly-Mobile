import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useThemeTokens } from '../src/hooks/useThemeTokens';
import { apiFetch } from '../src/services/apiClient';

interface PlanRow { id: string; code: string; name: string; billingCycle: string; priceInrPaisa: number; priceNprPaisa: number; }
interface RewardTier { id: 'basic' | 'standard' | 'premium_reward'; name: string; requiredAds: number; durationMinutes: number; }

export default function SubscriptionsScreen() {
  const { tokens } = useThemeTokens();
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [activeSub, setActiveSub] = useState<{ planCode: string; expiresAt: string } | null>(null);
  const [adFree, setAdFree] = useState<{ expiresAt: string } | null>(null);
  const [tiers, setTiers] = useState<RewardTier[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void Promise.all([
      apiFetch<{ data: PlanRow[] }>('/subscriptions/plans').then((r) => setPlans(r.data)),
      apiFetch<{ data: { planCode: string; expiresAt: string } | null }>('/subscriptions/me').then((r) => setActiveSub(r.data)),
      apiFetch<{ data: { expiresAt: string } | null }>('/rewards/entitlements/me').then((r) => setAdFree(r.data)),
      apiFetch<{ data: { rewardedTiers?: RewardTier[] } }>('/ads/config').then((r) => setTiers(r.data.rewardedTiers ?? [])),
    ])
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const startRewardSession = async (tierId: RewardTier['id']) => {
    try {
      const res = await apiFetch<{ data: { id: string; requiredAds: number; durationMinutes: number } }>('/rewards/sessions', {
        method: 'POST',
        body: JSON.stringify({ tierId }),
      });
      Alert.alert(
        'Test Reward Session Started',
        `Session ${res.data.id.slice(0, 8)}: Requires ${res.data.requiredAds} SSV-verified rewarded ads for ${res.data.durationMinutes} min ad-free Reels (live AdMob SDK awaiting client account).`,
      );
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Unable to start reward session');
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: tokens.canvas }]}>
      <View style={[styles.header, { backgroundColor: tokens.surface, borderBottomColor: tokens.divider }]}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={tokens.textPrimary} />
        </Pressable>
        <Text style={[styles.title, { color: tokens.textPrimary }]}>Premium & Ad-Free Reels</Text>
      </View>

      {loading ? (
        <ActivityIndicator color={tokens.primary} style={{ marginTop: 24 }} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
          <View style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
            <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 16 }}>Your Entitlements</Text>
            <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>
              Subscription: {activeSub ? `${activeSub.planCode} (until ${new Date(activeSub.expiresAt).toLocaleDateString()})` : 'Free plan'}
            </Text>
            <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>
              Ad-Free Reels: {adFree ? `Active until ${new Date(adFree.expiresAt).toLocaleTimeString()}` : 'Not active'}
            </Text>
          </View>

          <Text style={{ color: tokens.textSecondary, fontSize: 13, fontWeight: '700' }}>
            Subscription Plans (INR / NPR)
          </Text>
          {plans.map((p) => (
            <View key={p.id} style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
              <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 16 }}>{p.name}</Text>
              <Text style={{ color: tokens.textSecondary, fontSize: 13 }}>
                ₹ {(p.priceInrPaisa / 100).toFixed(0)} INR · NPR {(p.priceNprPaisa / 100).toFixed(0)} ({p.billingCycle})
              </Text>
              <Pressable
                onPress={() =>
                  Alert.alert(
                    'Payment Sandbox Pending',
                    'Razorpay/Cashfree (INR), eSewa/Khalti (NPR), Play Billing & StoreKit live capture require merchant KYC & store accounts.',
                  )
                }
                style={[styles.btn, { backgroundColor: tokens.primary, marginTop: 8 }]}
              >
                <Text style={{ color: tokens.onPrimary, fontWeight: '700' }}>Select Plan (Test Mode)</Text>
              </Pressable>
            </View>
          ))}

          <Text style={{ color: tokens.textSecondary, fontSize: 13, fontWeight: '700', marginTop: 4 }}>
            Rewarded Ad-Free Reels (SSV · Proposed 2/3/5 Rule Pending Approval)
          </Text>
          {tiers.map((t) => (
            <View key={t.id} style={[styles.card, { backgroundColor: tokens.surface, borderColor: tokens.divider }]}>
              <Text style={{ color: tokens.textPrimary, fontWeight: '700', fontSize: 15 }}>{t.name}</Text>
              <Text style={{ color: tokens.textSecondary, fontSize: 12 }}>
                {t.requiredAds} verified rewarded ads → {t.durationMinutes} min Ad-Free Reels
              </Text>
              <Pressable
                onPress={() => void startRewardSession(t.id)}
                style={[styles.btn, { backgroundColor: tokens.selectedSurface, borderColor: tokens.primary, borderWidth: 1, marginTop: 8 }]}
              >
                <Text style={{ color: tokens.primary, fontWeight: '600' }}>Start Verified Session</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', padding: 10, borderBottomWidth: 1, gap: 8 },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 18, fontWeight: '700' },
  card: { padding: 14, borderRadius: 10, borderWidth: 1, gap: 4 },
  btn: { minHeight: 42, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
