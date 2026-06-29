import { useEffect, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/utils/queryClient";
import { AUTH_EXPIRED_EVENT, ROUTES } from "@/utils/constants";
import { ToastViewport } from "@/components/common/ToastViewport";
import { toast } from "@/utils/toast";
import { useUiStore } from "@/state/ui.store";

interface AuthExpiredEventPayload {
  reason?: "manual" | "expired";
}

const AUTH_ROUTE_PATHNAMES = new Set<string>([
  ROUTES.login,
  ROUTES.loginOtp,
  ROUTES.register,
  ROUTES.requestPasswordReset,
  ROUTES.requestPasswordResetLegacy,
  ROUTES.requestPasswordResetConfirmation,
  ROUTES.resetPassword,
  ROUTES.resetPasswordResult,
  ROUTES.verifyEmail,
  ROUTES.verifyEmailPending,
  ROUTES.verifyPhone,
  ROUTES.verifyAccount,
  ROUTES.oauthGoogleCallback,
]);

export function AppProviders({ children }: { children: ReactNode }) {
  useEffect(() => {
    const onAuthExpired = (event: Event) => {
      const reason = (event as CustomEvent<AuthExpiredEventPayload>).detail?.reason ?? "expired";
      void queryClient.cancelQueries();
      queryClient.clear();
      useUiStore.getState().clearToasts();

      if (reason === "expired") {
        toast.warning("Session expired", "Please sign in again to continue.");
      }

      const isAuthRoute = AUTH_ROUTE_PATHNAMES.has(window.location.pathname);
      if (!isAuthRoute) {
        const nextRoute =
          reason === "expired" ? `${ROUTES.login}?reason=session-expired` : ROUTES.login;
        window.location.replace(nextRoute);
      }
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, onAuthExpired);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, onAuthExpired);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ToastViewport />
    </QueryClientProvider>
  );
}
