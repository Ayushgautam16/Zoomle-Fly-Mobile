import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { useThemeTokens } from '../hooks/useThemeTokens';

export function ZoomleLogo({ size = 26, showText = true }: { size?: number; showText?: boolean }) {
  const { tokens } = useThemeTokens();
  return (
    <View style={styles.row}>
      <View
        style={[
          styles.badge,
          {
            width: size,
            height: size,
            borderRadius: Math.round(size * 0.28),
            backgroundColor: tokens.primary,
          },
        ]}
      >
        <Ionicons name="paper-plane" size={Math.round(size * 0.56)} color="#FFFFFF" />
      </View>
      {showText && (
        <Text style={[styles.label, { color: tokens.textPrimary, fontSize: Math.round(size * 0.72) }]}>
          Zoomle Fly
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { alignItems: 'center', justifyContent: 'center' },
  label: { fontWeight: '700', letterSpacing: -0.3 },
});
