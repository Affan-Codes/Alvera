import { create } from "zustand";

export type ToastTone = "success" | "error" | "info" | "warning";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
  durationMs: number;
}

interface UiState {
  mobileNavOpen: boolean;
  checkoutPanelOpen: boolean;
  toasts: ToastMessage[];
  setMobileNavOpen: (open: boolean) => void;
  setCheckoutPanelOpen: (open: boolean) => void;
  pushToast: (toast: Omit<ToastMessage, "id"> & { id?: string }) => void;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
}

const DEFAULT_TOAST_DURATION_MS = 4000;

export const useUiStore = create<UiState>((set, get) => ({
  mobileNavOpen: false,
  checkoutPanelOpen: false,
  toasts: [],
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  setCheckoutPanelOpen: (open) => set({ checkoutPanelOpen: open }),
  pushToast: (toast) => {
    const id =
      toast.id ??
      (typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
    const durationMs = toast.durationMs > 0 ? toast.durationMs : DEFAULT_TOAST_DURATION_MS;
    const nextToast: ToastMessage = { ...toast, id, durationMs };

    set((state) => ({
      toasts: [nextToast, ...state.toasts].slice(0, 5),
    }));

    window.setTimeout(() => {
      get().dismissToast(id);
    }, durationMs);
  },
  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((toast) => toast.id !== id),
    })),
  clearToasts: () => set({ toasts: [] }),
}));
