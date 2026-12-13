import { create } from 'zustand';
import type { ThemeMode } from '../config/theme';
import type { SupportedLocale } from '../localization';

interface PreferencesState {
  themeMode: ThemeMode;
  locale: SupportedLocale;
  setThemeMode: (mode: ThemeMode) => void;
  setLocale: (locale: SupportedLocale) => void;
}

export const usePreferencesStore = create<PreferencesState>((set) => ({
  themeMode: 'system',
  locale: 'en',
  setThemeMode: (themeMode) => set({ themeMode }),
  setLocale: (locale) => set({ locale }),
}));
