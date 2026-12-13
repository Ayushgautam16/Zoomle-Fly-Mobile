export type SupportedLocale = 'en' | 'hi' | 'ne';

export interface MobileStrings {
  brand: string;
  tabs: {
    home: string;
    reels: string;
    create: string;
    communities: string;
    profile: string;
  };
  yourStory: string;
  themeLabel: string;
  phaseNotice: string;
}

export const MOBILE_STRINGS: Record<SupportedLocale, MobileStrings> = {
  en: {
    brand: 'Zoomle Fly',
    tabs: {
      home: 'Home',
      reels: 'Reels',
      create: 'Create',
      communities: 'Communities',
      profile: 'Profile',
    },
    yourStory: 'Your story',
    themeLabel: 'Theme',
    phaseNotice: 'Phase 2 Mobile Shell (Expo SDK 58 · Light & Dark)',
  },
  hi: {
    brand: 'ज़ूमल फ्लाई',
    tabs: {
      home: 'होम',
      reels: 'रील्स',
      create: 'बनाएँ',
      communities: 'समुदाय',
      profile: 'प्रोफ़ाइल',
    },
    yourStory: 'आपकी स्टोरी',
    themeLabel: 'थीम',
    phaseNotice: 'फ़ेज़ 2 मोबाइल शेल (लाइट और डार्क)',
  },
  ne: {
    brand: 'जुमल फ्लाई',
    tabs: {
      home: 'गृहपृष्ठ',
      reels: 'रिल्स',
      create: 'सिर्जना',
      communities: 'समुदायहरू',
      profile: 'प्रोफाइल',
    },
    yourStory: 'तपाईंको स्टोरी',
    themeLabel: 'थिम',
    phaseNotice: 'चरण २ मोबाइल शेल (लाइट र डार्क)',
  },
};
