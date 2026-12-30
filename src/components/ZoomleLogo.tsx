import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { useThemeTokens } from '../hooks/useThemeTokens';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const DARK_MARK = require('../../assets/zoomlefly-logo-mark.png') as number;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const LIGHT_MARK = require('../../assets/zoomlefly-logo-mark-light.png') as number;

/**
 * Monochrome Zoomlefly app logo mark + single-word "Zoomlefly" wordmark (zero gap).
 */
export function ZoomleLogo({ size = 26, showText = true }: { size?: number; showText?: boolean }) {
  const { tokens, isDark } = useThemeTokens();
  return (
    <View style={styles.row}>
      <Image
        source={isDark ? LIGHT_MARK : DARK_MARK}
        style={{
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.24),
        }}
        contentFit="contain"
        accessibilityLabel="Zoomlefly logo"
      />
      {showText && (
        <Text
          style={[
            styles.label,
            { color: tokens.textPrimary, fontSize: Math.round(size * 0.78) },
          ]}
        >
          Zoomlefly
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  label: { fontWeight: '800', letterSpacing: -0.7 },
});
