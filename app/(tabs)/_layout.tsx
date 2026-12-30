import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { useThemeTokens } from '../../src/hooks/useThemeTokens';
import { MOBILE_STRINGS } from '../../src/localization';
import { usePreferencesStore } from '../../src/store/usePreferencesStore';

export default function TabsLayout() {
  const { tokens } = useThemeTokens();
  const locale = usePreferencesStore((s) => s.locale);
  const t = MOBILE_STRINGS[locale];

  const tabIcon = (
    name: React.ComponentProps<typeof Ionicons>['name'],
    focusedName: React.ComponentProps<typeof Ionicons>['name'],
    focused: boolean,
  ) => (
    <View
      style={{
        width: 52,
        height: 30,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? tokens.selectedSurface : 'transparent',
      }}
    >
      <Ionicons
        name={focused ? focusedName : name}
        size={22}
        color={focused ? tokens.primary : tokens.textSecondary}
      />
    </View>
  );

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tokens.primary,
        tabBarInactiveTintColor: tokens.textSecondary,
        tabBarIconStyle: { width: 52, height: 30, marginBottom: 2 },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600', marginBottom: 4 },
        tabBarStyle: {
          backgroundColor: tokens.surface,
          borderTopColor: tokens.divider,
          borderTopWidth: 1,
          minHeight: 68,
          paddingTop: 6,
          paddingBottom: 6,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t.tabs.home,
          tabBarIcon: ({ focused }) => tabIcon('home-outline', 'home', focused),
        }}
      />
      <Tabs.Screen
        name="reels"
        options={{
          title: t.tabs.reels,
          tabBarIcon: ({ focused }) => tabIcon('play-circle-outline', 'play-circle', focused),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: t.tabs.create,
          tabBarIcon: ({ focused }) => tabIcon('add-circle-outline', 'add-circle', focused),
        }}
      />
      <Tabs.Screen
        name="communities"
        options={{
          title: t.tabs.communities,
          tabBarIcon: ({ focused }) => tabIcon('people-outline', 'people', focused),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t.tabs.profile,
          tabBarIcon: ({ focused }) => tabIcon('person-outline', 'person', focused),
        }}
      />
    </Tabs>
  );
}
