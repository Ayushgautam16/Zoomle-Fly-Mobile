import { create } from 'zustand';

interface ZoraStore {
  open: boolean;
  setOpen: (v: boolean) => void;
  toggle: () => void;
}

export const useZoraStore = create<ZoraStore>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
  toggle: () => set((s) => ({ open: !s.open })),
}));
