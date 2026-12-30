export type SupportedLocale = 'en' | 'hi' | 'ne';

export interface MobileStrings {
  brand: string;
  tabs: { home: string; reels: string; create: string; communities: string; profile: string };
  yourStory: string;
  themeLabel: string;
  languageLabel: string;
  auth: {
    signIn: string;
    signUp: string;
    signOut: string;
    identifierPlaceholder: string;
    passwordPlaceholder: string;
    displayNamePlaceholder: string;
    handlePlaceholder: string;
    emailPlaceholder: string;
    newHere: string;
    haveAccount: string;
    welcomeTitle: string;
    welcomeSub: string;
  };
  actions: {
    publish: string;
    join: string;
    joined: string;
    follow: string;
    following: string;
    send: string;
    retry: string;
    cancel: string;
    save: string;
    search: string;
    unlock: string;
    lock: string;
    enroll: string;
    register: string;
    submitQuiz: string;
  };
  dalle: {
    title: string;
    subtitle: string;
    placeholder: string;
    unconfiguredNotice: string;
    suggestion1: string;
    suggestion2: string;
    suggestion3: string;
  };
  ecosystem: {
    messages: string;
    videos: string;
    courses: string;
    events: string;
    challenges: string;
    subscriptions: string;
    notifications: string;
    settings: string;
  };
}

export const MOBILE_STRINGS: Record<SupportedLocale, MobileStrings> = {
  en: {
    brand: 'Zoomle Fly',
    tabs: { home: 'Home', reels: 'Reels', create: 'Create', communities: 'Communities', profile: 'Profile' },
    yourStory: 'Your story',
    themeLabel: 'Appearance',
    languageLabel: 'Language',
    auth: {
      signIn: 'Sign In',
      signUp: 'Create Account',
      signOut: 'Sign Out',
      identifierPlaceholder: 'Email, phone, or handle',
      passwordPlaceholder: 'Password',
      displayNamePlaceholder: 'Display name',
      handlePlaceholder: 'Username handle (letters, numbers, _)',
      emailPlaceholder: 'Email address',
      newHere: 'New here? Create an account',
      haveAccount: 'Already have an account? Sign in',
      welcomeTitle: 'Welcome to Zoomle Fly',
      welcomeSub: 'Sign in to explore feeds, reels, communities, courses, events, and Dalle AI.',
    },
    actions: {
      publish: 'Publish', join: 'Join', joined: 'Joined', follow: 'Follow', following: 'Following',
      send: 'Send', retry: 'Retry', cancel: 'Cancel', save: 'Save', search: 'Search',
      unlock: 'Unlock', lock: 'Lock Chat', enroll: 'Enroll', register: 'Register', submitQuiz: 'Submit Answers',
    },
    dalle: {
      title: 'Dalle Assistant',
      subtitle: 'Text assistant only',
      placeholder: 'Ask Dalle anything…',
      unconfiguredNotice: 'Live AI provider key is not configured in this UAT build. No fake answers are generated.',
      suggestion1: 'Summarize a topic',
      suggestion2: 'Quiz study tips',
      suggestion3: 'Help me explore Zoomle Fly',
    },
    ecosystem: {
      messages: 'Messages', videos: 'Videos & Channels', courses: 'Learn & Courses',
      events: 'Events', challenges: 'Puzzles & Quizzes', subscriptions: 'Premium & Ad-Free',
      notifications: 'Notifications', settings: 'Settings & Privacy',
    },
  },
  hi: {
    brand: 'ज़ूमल फ्लाई',
    tabs: { home: 'होम', reels: 'रील्स', create: 'बनाएँ', communities: 'समुदाय', profile: 'प्रोफ़ाइल' },
    yourStory: 'आपकी स्टोरी',
    themeLabel: 'थीम',
    languageLabel: 'भाषा',
    auth: {
      signIn: 'लॉग इन करें',
      signUp: 'खाता बनाएँ',
      signOut: 'लॉग आउट',
      identifierPlaceholder: 'ईमेल, फ़ोन या हैंडल',
      passwordPlaceholder: 'पासवर्ड',
      displayNamePlaceholder: 'पूरा नाम',
      handlePlaceholder: 'यूज़रनेम हैंडल',
      emailPlaceholder: 'ईमेल पता',
      newHere: 'नए हैं? खाता बनाएँ',
      haveAccount: 'पहले से खाता है? लॉग इन करें',
      welcomeTitle: 'ज़ूमल फ्लाई में स्वागत है',
      welcomeSub: 'फ़ीड, रील्स, समुदाय, कोर्स, इवेंट्स और Dalle AI देखने के लिए लॉग इन करें।',
    },
    actions: {
      publish: 'प्रकाशित करें', join: 'जुड़ें', joined: 'जुड़े', follow: 'फ़ॉलो करें', following: 'फ़ॉलोइंग',
      send: 'भेजें', retry: 'पुनः प्रयास', cancel: 'रद्द करें', save: 'सहेजें', search: 'खोजें',
      unlock: 'अनलॉक', lock: 'चैट लॉक', enroll: 'नामांकन', register: 'पंजीकरण', submitQuiz: 'उत्तर जमा करें',
    },
    dalle: {
      title: 'Dalle सहायक',
      subtitle: 'केवल टेक्स्ट सहायक',
      placeholder: 'Dalle से कुछ भी पूछें…',
      unconfiguredNotice: 'इस UAT बिल्ड में लाइव AI कुंजी सक्रिय नहीं है। नकली उत्तर नहीं दिखाए जाते।',
      suggestion1: 'विषय का सारांश बताएँ',
      suggestion2: 'क्विज़ की तैयारी के टिप्स',
      suggestion3: 'ज़ूमल फ्लाई गाइड',
    },
    ecosystem: {
      messages: 'संदेश', videos: 'वीडियो और चैनल', courses: 'सीखें और कोर्स',
      events: 'इवेंट्स', challenges: 'पहेलियाँ और क्विज़', subscriptions: 'प्रीमियम और ऐड-फ़्री',
      notifications: 'सूचनाएँ', settings: 'सेटिंग्स और गोपनीयता',
    },
  },
  ne: {
    brand: 'जुमल फ्लाई',
    tabs: { home: 'गृहपृष्ठ', reels: 'रिल्स', create: 'सिर्जना', communities: 'समुदायहरू', profile: 'प्रोफाइल' },
    yourStory: 'तपाईंको स्टोरी',
    themeLabel: 'थिम',
    languageLabel: 'भाषा',
    auth: {
      signIn: 'साइन इन',
      signUp: 'खाता बनाउनुहोस्',
      signOut: 'साइन आउट',
      identifierPlaceholder: 'इमेल, फोन वा ह्यान्डल',
      passwordPlaceholder: 'पासवर्ड',
      displayNamePlaceholder: 'पूरा नाम',
      handlePlaceholder: 'युजरनेम ह्यान्डल',
      emailPlaceholder: 'इमेल ठेगाना',
      newHere: 'नयाँ हुनुहुन्छ? खाता बनाउनुहोस्',
      haveAccount: 'पहिले नै खाता छ? साइन इन',
      welcomeTitle: 'जुमल फ्लाईमा स्वागत छ',
      welcomeSub: 'फिड, रिल्स, समुदाय, कोर्स, कार्यक्रम र Dalle AI प्रयोग गर्न साइन इन गर्नुहोस्।',
    },
    actions: {
      publish: 'प्रकाशित', join: 'जोडिनुहोस्', joined: 'जोडिएको', follow: 'फलो', following: 'फलोइङ',
      send: 'पठाउनुहोस्', retry: 'पुनः प्रयास', cancel: 'रद्द', save: 'बचत', search: 'खोज्नुहोस्',
      unlock: 'अनलक', lock: 'च्याट लक', enroll: 'भर्ना', register: 'दर्ता', submitQuiz: 'उत्तर पठाउनुहोस्',
    },
    dalle: {
      title: 'Dalle सहायक',
      subtitle: 'टेक्स्ट सहायक मात्र',
      placeholder: 'Dalle लाई सोध्नुहोस्…',
      unconfiguredNotice: 'यो UAT बिल्डमा लाइभ AI कुञ्जी जडान गरिएको छैन। नक्कली उत्तर देखाइँदैन।',
      suggestion1: 'विषयको सारांश',
      suggestion2: 'क्विज तयारी टिप्स',
      suggestion3: 'जुमल फ्लाई गाइड',
    },
    ecosystem: {
      messages: 'सन्देशहरू', videos: 'भिडियो र च्यानल', courses: 'सिक्नुहोस् र कोर्स',
      events: 'कार्यक्रमहरू', challenges: 'पजल र क्विज', subscriptions: 'प्रिमियम र विज्ञापन-रहित',
      notifications: 'सूचनाहरू', settings: 'सेटिङ र गोपनीयता',
    },
  },
};
