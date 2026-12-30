import { create } from 'zustand';
import type { SupportedLocale } from '../localization';

export interface MobileAuthUser {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl?: string | null;
  preferredLanguage: SupportedLocale;
}

interface AuthState {
  user: MobileAuthUser | null;
  checked: boolean;
  setUser: (user: MobileAuthUser | null) => void;
  setChecked: (checked: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  checked: false,
  setUser: (user) => set({ user }),
  setChecked: (checked) => set({ checked }),
}));
