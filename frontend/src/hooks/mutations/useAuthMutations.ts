import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { authApi } from "@/api/auth.api";
import { authService } from "@/services/auth.service";
import { authSessionService } from "@/services/auth-session.service";
import { useAuthStore } from "@/state/auth.store";
import { queryKeys } from "@/utils/queryKeys";
import { getErrorCode } from "@/utils/errors";
import { toast } from "@/utils/toast";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  OAUTH_STATE_INVALID: "OAuth session expired. Please try again.",
  OAUTH_STATE_ALREADY_USED: "OAuth session expired. Please try again.",
  OAUTH_STATE_EXPIRED: "OAuth session timed out. Please try again.",
  GOOGLE_EMAIL_NOT_VERIFIED: "Your Google account email is not verified.",
};

function handleAuthMutationError(error: unknown): void {
  const code = getErrorCode(error);
  if (!code) return;

  if (code === "REFRESH_TOKEN_REUSE_DETECTED") {
    toast.warning(
      "Session security warning",
      "Your session may have been compromised. Please log in again."
    );
    authSessionService.clearSession("expired");
    return;
  }

  if (code === "SESSION_REVOKED") {
    authSessionService.clearSession("expired");
    return;
  }

  const oauthMessage = OAUTH_ERROR_MESSAGES[code];
  if (oauthMessage) {
    toast.error("Authentication failed", oauthMessage);
  }
}

async function refreshAuthCache(queryClient: QueryClient): Promise<void> {
  await queryClient.invalidateQueries({ queryKey: queryKeys.auth.me() });
}

function seedAuthCache(
  queryClient: QueryClient,
  user: import("@/types").AuthUser,
  sessionVersion: number
): void {
  queryClient.setQueryData([...queryKeys.auth.me(), sessionVersion], { user });
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { email: string; password: string }) => authService.login(payload),
    onSuccess: async (user) => {
      const sessionVersion = useAuthStore.getState().sessionVersion;
      seedAuthCache(queryClient, user, sessionVersion);
      await refreshAuthCache(queryClient);
    },
    onError: handleAuthMutationError,
  });
}

export function useRegisterMutation() {
  return useMutation({
    mutationFn: (payload: { fullName: string; email: string; password: string }) =>
      authService.register(payload),
    onError: handleAuthMutationError,
  });
}

export function useLoginOtpMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { phone: string; loginToken: string }) => authService.loginWithOtp(payload),
    onSuccess: async (user) => {
      const sessionVersion = useAuthStore.getState().sessionVersion;
      seedAuthCache(queryClient, user, sessionVersion);
      await refreshAuthCache(queryClient);
    },
    onError: handleAuthMutationError,
  });
}

export function useLogoutMutation() {
  return useMutation({
    mutationFn: () => authService.logout(),
  });
}

export function useVerifyEmailMutation() {
  return useMutation({
    mutationFn: (token: string) => authApi.verifyEmail({ token }),
    onError: handleAuthMutationError,
  });
}

export function useResendVerificationMutation() {
  return useMutation({
    mutationFn: (email: string) => authService.resendVerification(email),
    onError: handleAuthMutationError,
  });
}

export function useSendPhoneOtpMutation() {
  return useMutation({
    mutationFn: (phone: string) => authApi.sendPhoneOtp({ phone }),
    onError: handleAuthMutationError,
  });
}

export function useRequestLoginOtpMutation() {
  return useMutation({
    mutationFn: (phone: string) => authService.requestLoginOtp(phone),
    onError: handleAuthMutationError,
  });
}

export function useVerifyLoginOtpMutation() {
  return useMutation({
    mutationFn: (payload: { phone: string; otp: string }) => authService.verifyLoginOtp(payload),
    onError: handleAuthMutationError,
  });
}

export function useRequestPasswordResetMutation() {
  return useMutation({
    mutationFn: (email: string) => authService.requestPasswordReset(email),
    onError: handleAuthMutationError,
  });
}

export function useResetPasswordMutation() {
  return useMutation({
    mutationFn: (payload: { token: string; newPassword: string }) => authService.resetPassword(payload),
    onError: handleAuthMutationError,
  });
}

export function useVerifyPhoneOtpMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { phone: string; otp: string }) => authApi.verifyPhoneOtp(payload),
    onSuccess: async () => {
      await refreshAuthCache(queryClient);
    },
    onError: handleAuthMutationError,
  });
}
