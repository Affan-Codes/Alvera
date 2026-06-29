import { useQuery } from "@tanstack/react-query";
import { authApi } from "@/api/auth.api";
import { refreshSession } from "@/api/refreshSession";
import type { AppApiError } from "@/types";
import { authSessionService } from "@/services/auth-session.service";
import { useAuthStore } from "@/state/auth.store";
import { queryKeys } from "@/utils/queryKeys";

const REFRESHABLE_SESSION_CODES = new Set([
  "ACCESS_TOKEN_EXPIRED",
  "ACCESS_TOKEN_INVALID",
  "ACCESS_TOKEN_MISSING",
]);

function canAttemptSessionRefresh(error: unknown): boolean {
  const appError = error as AppApiError;
  if (appError?.status !== 401) return false;
  if (!appError?.code) return false;
  if (!REFRESHABLE_SESSION_CODES.has(appError.code)) return false;
  if (appError.code === "ACCESS_TOKEN_MISSING" && !authSessionService.hasSession()) {
    return false;
  }
  return true;
}

async function fetchMeWithRefreshFallback(): Promise<Awaited<ReturnType<typeof authApi.me>>> {
  try {
    return await authApi.me();
  } catch (error) {
    if (!canAttemptSessionRefresh(error)) {
      throw error;
    }

    try {
      await refreshSession();
      return await authApi.me();
    } catch (refreshError) {
      if (authSessionService.hasSession()) {
        authSessionService.clearSession("expired");
      }
      throw refreshError;
    }
  }
}

export function useMeQuery() {
  const sessionVersion = useAuthStore((state) => state.sessionVersion);

  return useQuery({
    queryKey: [...queryKeys.auth.me(), sessionVersion],
    queryFn: fetchMeWithRefreshFallback,
    enabled: true,
    staleTime: 10 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
