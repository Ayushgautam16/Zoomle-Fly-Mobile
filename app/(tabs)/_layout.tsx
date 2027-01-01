import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeTokens } from '../../src/hooks/useThemeTokens';
import { MOBILE_STRINGS } from '../../src/localization';
import { resolveMediaUrl } from '../../src/services/apiClient';
import { useAuthStore } from '../../src/store/useAuthStore';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

/**
 * Tight Instagram-style monochrome bottom tab bar (5 crisp icons, zero blue pills, minimal height).
 */
export default function TabsLayout() {
  const { tokens } = useThemeTokens();
  const insets = useSafeAreaInsets();
  const locale = usePreferencesStore((s) => s.locale);
  const user = useAuthStore((s) => s.user);
  const t = MOBILE_STRINGS[locale];
  const avatarUri = user?.avatarUrl ? resolveMediaUrl(user.avatarUrl) : null;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        sceneStyle: { backgroundColor: tokens.canvas },
        tabBarShowLabel: false,
        tabBarActiveTintColor: tokens.textPrimary,
        tabBarInactiveTintColor: tokens.textSecondary,
        tabBarStyle: {
          backgroundColor: tokens.surface,
          borderTopColor: tokens.divider,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 52 + insets.bottom,
          paddingTop: 4,
          paddingBottom: Math.max(4, insets.bottom),
        },
        tabBarIconStyle: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t.tabs.home,
          tabBarIcon: ({ focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={24} color={focused ? tokens.textPrimary : tokens.textSecondary} />
          ),
        }}
      />
      <Tabs.Screen
        name="reels"
        options={{
          title: t.tabs.reels,
          tabBarIcon: ({ focused }) => (
            <Ionicons name={focused ? 'play-circle' : 'play-circle-outline'} size={25} color={focused ? tokens.textPrimary : tokens.textSecondary} />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: t.tabs.create,
          tabBarIcon: ({ focused }) => (
            <Ionicons name={focused ? 'add-circle' : 'add-circle-outline'} size={26} color={focused ? tokens.textPrimary : tokens.textSecondary} />
          ),
        }}
      />
      <Tabs.Screen
        name="communities"
        options={{
          title: t.tabs.communities,
          tabBarIcon: ({ focused }) => (
            <Ionicons name={focused ? 'compass' : 'compass-outline'} size={25} color={focused ? tokens.textPrimary : tokens.textSecondary} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t.tabs.profile,
          tabBarIcon: ({ focused }) =>
            avatarUri ? (
              <View
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 13,
                  borderWidth: focused ? 2 : 1,
                  borderColor: focused ? tokens.textPrimary : tokens.divider,
                  overflow: 'hidden',
                }}
              >
                <Image source={{ uri: avatarUri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
              </View>
            ) : (
              <Ionicons name={focused ? 'person-circle' : 'person-circle-outline'} size={26} color={focused ? tokens.textPrimary : tokens.textSecondary} />
            ),
        }}
      />
    </Tabs>
  );
}
