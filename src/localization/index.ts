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
    demoContinue: string;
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
    shortName: string;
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
    brand: 'Zoomlefly',
    tabs: { home: 'Home', reels: 'Reels', create: 'Create', communities: 'Explore', profile: 'Profile' },
    yourStory: 'Your story',
    themeLabel: 'Appearance',
    languageLabel: 'Language',
    auth: {
      signIn: 'Sign In',
      signUp: 'Create Account',
      signOut: 'Sign Out',
      demoContinue: 'Enter Demo (No Password)',
      identifierPlaceholder: 'Email, phone, or handle',
      passwordPlaceholder: 'Password',
      displayNamePlaceholder: 'Display name',
      handlePlaceholder: 'Username handle (letters, numbers, _)',
      emailPlaceholder: 'Email address',
      newHere: 'New here? Create an account',
      haveAccount: 'Already have an account? Sign in',
      welcomeTitle: 'Welcome to Zoomlefly',
      welcomeSub: 'Photos, reels, stories, communities, learning, and Zora AI.',
    },
    actions: {
      publish: 'Share', join: 'Join', joined: 'Joined', follow: 'Follow', following: 'Following',
      send: 'Send', retry: 'Retry', cancel: 'Cancel', save: 'Save', search: 'Search',
      unlock: 'Unlock', lock: 'Lock Chat', enroll: 'Enroll', register: 'Register', submitQuiz: 'Submit',
    },
    dalle: {
      title: 'Zora AI',
      shortName: 'Zora',
      subtitle: 'Zoomlefly text assistant',
      placeholder: 'Ask Zora anything…',
      unconfiguredNotice: 'Live AI key is not connected in this UAT environment yet. Zero fake answers are generated.',
      suggestion1: 'Caption ideas',
      suggestion2: 'Quiz study tips',
      suggestion3: 'Explore Zoomlefly',
    },
    ecosystem: {
      messages: 'Messages', videos: 'Videos', courses: 'Courses',
      events: 'Events', challenges: 'Quizzes', subscriptions: 'Premium',
      notifications: 'Activity', settings: 'Settings',
    },
  },
  hi: {
    brand: 'ज़ूमलफ्लाई',
    tabs: { home: 'होम', reels: 'रील्स', create: 'बनाएँ', communities: 'समुदाय', profile: 'प्रोफ़ाइल' },
    yourStory: 'आपकी स्टोरी',
    themeLabel: 'थीम',
    languageLabel: 'भाषा',
    auth: {
      signIn: 'लॉग इन',
      signUp: 'खाता बनाएँ',
      signOut: 'लॉग आउट',
      demoContinue: 'डेमो खोलें (बिना पासवर्ड)',
      identifierPlaceholder: 'ईमेल, फ़ोन या हैंडल',
      passwordPlaceholder: 'पासवर्ड',
      displayNamePlaceholder: 'पूरा नाम',
      handlePlaceholder: 'यूज़रनेम हैंडल',
      emailPlaceholder: 'ईमेल पता',
      newHere: 'नए हैं? खाता बनाएँ',
      haveAccount: 'पहले से खाता है? लॉग इन',
      welcomeTitle: 'ज़ूमलफ्लाई में स्वागत है',
      welcomeSub: 'फ़ोटो, रील्स, स्टोरी, समुदाय, कोर्स और Zora AI।',
    },
    actions: {
      publish: 'शेयर करें', join: 'जुड़ें', joined: 'जुड़े', follow: 'फ़ॉलो', following: 'फ़ॉलोइंग',
      send: 'भेजें', retry: 'पुनः प्रयास', cancel: 'रद्द', save: 'सहेजें', search: 'खोजें',
      unlock: 'अनलॉक', lock: 'लॉक', enroll: 'नामांकन', register: 'रजिस्टर', submitQuiz: 'जमा करें',
    },
    dalle: {
      title: 'Zora AI',
      shortName: 'Zora',
      subtitle: 'ज़ूमलफ्लाई टेक्स्ट सहायक',
      placeholder: 'Zora से कुछ भी पूछें…',
      unconfiguredNotice: 'इस UAT बिल्ड में लाइव AI कुंजी सक्रिय नहीं है। नकली उत्तर नहीं दिखाए जाते।',
      suggestion1: 'कैप्शन आइडिया',
      suggestion2: 'क्विज़ टिप्स',
      suggestion3: 'ज़ूमलफ्लाई गाइड',
    },
    ecosystem: {
      messages: 'संदेश', videos: 'वीडियो', courses: 'कोर्स',
      events: 'इवेंट्स', challenges: 'क्विज़', subscriptions: 'प्रीमियम',
      notifications: 'सूचनाएँ', settings: 'सेटिंग्स',
    },
  },
  ne: {
    brand: 'जुमलफ्लाई',
    tabs: { home: 'होम', reels: 'रिल्स', create: 'सिर्जना', communities: 'समुदाय', profile: 'प्रोफाइल' },
    yourStory: 'तपाईंको स्टोरी',
    themeLabel: 'थिम',
    languageLabel: 'भाषा',
    auth: {
      signIn: 'साइन इन',
      signUp: 'खाता बनाउनुहोस्',
      signOut: 'साइन आउट',
      demoContinue: 'डेमो खोल्नुहोस् (पासवर्ड बिना)',
      identifierPlaceholder: 'इमेल, फोन वा ह्यान्डल',
      passwordPlaceholder: 'पासवर्ड',
      displayNamePlaceholder: 'पूरा नाम',
      handlePlaceholder: 'युजरनेम ह्यान्डल',
      emailPlaceholder: 'इमेल ठेगाना',
      newHere: 'नयाँ हुनुहुन्छ? खाता बनाउनुहोस्',
      haveAccount: 'पहिले नै खाता छ? साइन इन',
      welcomeTitle: 'जुमलफ्लाईमा स्वागत छ',
      welcomeSub: 'फोटो, रिल्स, स्टोरी, समुदाय, कोर्स र Zora AI।',
    },
    actions: {
      publish: 'सेयर', join: 'जोडिनुहोस्', joined: 'जोडिएको', follow: 'फलो', following: 'फलोइङ',
      send: 'पठाउनुहोस्', retry: 'पुनः प्रयास', cancel: 'रद्द', save: 'बचत', search: 'खोज्नुहोस्',
      unlock: 'अनलक', lock: 'लक', enroll: 'भर्ना', register: 'दर्ता', submitQuiz: 'पठाउनुहोस्',
    },
    dalle: {
      title: 'Zora AI',
      shortName: 'Zora',
      subtitle: 'जुमलफ्लाई टेक्स्ट सहायक',
      placeholder: 'Zora लाई सोध्नुहोस्…',
      unconfiguredNotice: 'यो UAT बिल्डमा लाइभ AI कुञ्जी जडान गरिएको छैन। नक्कली उत्तर देखाइँदैन।',
      suggestion1: 'क्याप्सन आइडिया',
      suggestion2: 'क्विज टिप्स',
      suggestion3: 'जुमलफ्लाई गाइड',
    },
    ecosystem: {
      messages: 'सन्देश', videos: 'भिडियो', courses: 'कोर्स',
      events: 'कार्यक्रम', challenges: 'क्विज', subscriptions: 'प्रिमियम',
      notifications: 'सूचना', settings: 'सेटिङ',
    },
  },
};
