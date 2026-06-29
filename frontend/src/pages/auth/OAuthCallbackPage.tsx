import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert, Loader2 } from "lucide-react";
import { authApi } from "@/api/auth.api";
import { authSessionService } from "@/services/auth-session.service";
import { useAuthStore } from "@/state/auth.store";
import { ROUTES } from "@/utils/constants";
import { usePageMeta } from "@/hooks/usePageMeta";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthStatusScreen } from "@/components/auth/AuthStatusScreen";
import { resolvePostAuth } from "@/auth/resolvePostAuth";
import { queryKeys } from "@/utils/queryKeys";

type OAuthCallbackStatus =
  | { type: "loading"; message: string }
  | { type: "error"; message: string };

function toRouteState(nextRoute: string | null): {
  pathname: string;
  search: string;
  hash: string;
} | undefined {
  if (!nextRoute) return undefined;

  try {
    const url = new URL(nextRoute, window.location.origin);
    if (url.origin !== window.location.origin) {
      return undefined;
    }

    return {
      pathname: url.pathname,
      search: url.search,
      hash: url.hash,
    };
  } catch {
    return undefined;
  }
}

export default function OAuthCallbackPage() {
  usePageMeta("Sign-In Success");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<OAuthCallbackStatus>({
    type: "loading",
    message: "Getting you in...",
  });

  useEffect(() => {
    const run = async () => {
      try {
        const sessionVersion = useAuthStore.getState().sessionVersion;
        const meResponse = await queryClient.fetchQuery({
          queryKey: [...queryKeys.auth.me(), sessionVersion],
          queryFn: () => authApi.me(),
          staleTime: 0,
        });

        authSessionService.markSessionEstablished();

        const updatedSessionVersion = useAuthStore.getState().sessionVersion;
        queryClient.setQueryData([...queryKeys.auth.me(), updatedSessionVersion], meResponse);

        const intendedRoute = params.get("next");

        if (!meResponse.user.isEmailVerified || !meResponse.user.isPhoneVerified) {
          navigate(ROUTES.verifyAccount, {
            replace: true,
            state: { from: toRouteState(intendedRoute) },
          });
          return;
        }

        const destination = resolvePostAuth(meResponse.user, intendedRoute);
        navigate(destination, { replace: true });
      } catch {
        setStatus({
          type: "error",
          message: "Something went wrong. Please try again.",
        });
      }
    };

    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate, params, queryClient]);

  const isError = status.type === "error";
  const icon = isError ? (
    <CircleAlert className="h-6 w-6" aria-hidden="true" />
  ) : (
    <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
  );
  const title = isError ? "Sign-in failed" : "Signing you in.";
  const description = isError ? status.message : "Just a moment...";

  return (
    <AuthCard>
      <AuthStatusScreen
        icon={icon}
        tone={isError ? "error" : "default"}
        title={title}
        description={description}
        primaryAction={isError ? { label: "Try again", to: ROUTES.login } : undefined}
      />
    </AuthCard>
  );
}
