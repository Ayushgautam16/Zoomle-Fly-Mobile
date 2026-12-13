import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useColorScheme } from 'react-native';
import { DARK_THEME, LIGHT_THEME } from '../../src/config/theme';
import { MOBILE_STRINGS } from '../../src/localization';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

export default function TabsLayout() {
  const systemScheme = useColorScheme();
  const { themeMode, locale } = usePreferencesStore();
  const tokens =
    themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark')
      ? DARK_THEME
      : LIGHT_THEME;
  const t = MOBILE_STRINGS[locale];

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tokens.primary,
        tabBarInactiveTintColor: tokens.textSecondary,
        tabBarStyle: {
          backgroundColor: tokens.surface,
          borderTopColor: tokens.divider,
          borderTopWidth: 1,
          minHeight: 60,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t.tabs.home,
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'home' : 'home-outline'}
              size={22}
              color={focused ? tokens.primary : tokens.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="reels"
        options={{
          title: t.tabs.reels,
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'play-circle' : 'play-circle-outline'}
              size={22}
              color={focused ? tokens.primary : tokens.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: t.tabs.create,
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'add-circle' : 'add-circle-outline'}
              size={22}
              color={focused ? tokens.primary : tokens.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="communities"
        options={{
          title: t.tabs.communities,
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'people' : 'people-outline'}
              size={22}
              color={focused ? tokens.primary : tokens.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t.tabs.profile,
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'person' : 'person-outline'}
              size={22}
              color={focused ? tokens.primary : tokens.textSecondary}
            />
          ),
        }}
      />
    </Tabs>
  );
}
