import { create } from "zustand";

interface AuthState {
  sessionVersion: number;
  hasSession: boolean;
  markSessionEstablished: () => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  sessionVersion: 0,
  hasSession: false,
  markSessionEstablished: () => {
    set((state) => ({ sessionVersion: state.sessionVersion + 1, hasSession: true }));
  },
  clearSession: () => {
    set((state) => ({ sessionVersion: state.sessionVersion + 1, hasSession: false }));
  },
}));
