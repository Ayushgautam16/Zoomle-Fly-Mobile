import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Zoomle Fly',
  slug: 'zoomle-fly',
  version: '0.1.0',
  scheme: 'zoomlefly',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  ios: {
    bundleIdentifier: 'com.zoomlefly.app',
    supportsTablet: true,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: 'com.zoomlefly.app',
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-localization',
  ],
  extra: {
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1',
    admobAndroidAppId:
      process.env.EXPO_PUBLIC_ADMOB_ANDROID_APP_ID ?? 'ca-app-pub-3940256099942544~3347511713',
    admobIosAppId:
      process.env.EXPO_PUBLIC_ADMOB_IOS_APP_ID ?? 'ca-app-pub-3940256099942544~1458002511',
  },
};

export default config;
