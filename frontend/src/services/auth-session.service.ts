import { useAuthStore } from "@/state/auth.store";
import { AUTH_EXPIRED_EVENT } from "@/utils/constants";

type SessionEndReason = "manual" | "expired";

interface AuthExpiredEventPayload {
  reason: SessionEndReason;
}

function emitAuthSessionEnd(reason: SessionEndReason): void {
  if (reason === "expired") {
    if (window.__aaysha_authExpiredDispatched) return;
    window.__aaysha_authExpiredDispatched = true;
  }
  window.dispatchEvent(
    new CustomEvent<AuthExpiredEventPayload>(AUTH_EXPIRED_EVENT, {
      detail: { reason },
    })
  );
}

export const authSessionService = {
  markSessionEstablished() {
    window.__aaysha_authExpiredDispatched = false;
    useAuthStore.getState().markSessionEstablished();
  },

  hasSession(): boolean {
    return useAuthStore.getState().hasSession;
  },

  clearSession(reason: SessionEndReason = "manual"): void {
    if (reason === "expired" && window.__aaysha_authExpiredDispatched) {
      return;
    }

    if (reason === "manual") {
      window.__aaysha_authExpiredDispatched = false;
    }

    useAuthStore.getState().clearSession();
    emitAuthSessionEnd(reason);
  },
};
