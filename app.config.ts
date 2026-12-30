import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Zoomlefly',
  slug: 'zoomle-fly',
  version: '0.1.0',
  scheme: 'zoomlefly',
  orientation: 'portrait',
  icon: './assets/zoomlefly-logo-icon-1024.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'com.zoomlefly.app',
    supportsTablet: true,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      NSCameraUsageDescription: 'Zoomle Fly uses the camera to capture photos and short videos for posts, stories, and reels.',
      NSPhotoLibraryUsageDescription: 'Zoomle Fly accesses your photo library so you can attach images and videos to posts and profiles.',
    },
  },
  android: {
    package: 'com.zoomlefly.app',
    versionCode: 1,
    permissions: ['INTERNET', 'ACCESS_NETWORK_STATE'],
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-localization',
    'expo-font',
    'expo-video',
    [
      'expo-image-picker',
      {
        photosPermission: 'Allow Zoomle Fly to access your photos for posts, stories, and profile pictures.',
      },
    ],
  ],
  extra: {
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? '',
    socketUrl: process.env.EXPO_PUBLIC_SOCKET_URL ?? '',
    admobAndroidAppId:
      process.env.EXPO_PUBLIC_ADMOB_ANDROID_APP_ID ?? 'ca-app-pub-3940256099942544~3347511713',
    admobIosAppId:
      process.env.EXPO_PUBLIC_ADMOB_IOS_APP_ID ?? 'ca-app-pub-3940256099942544~1458002511',
  },
};

export default config;
