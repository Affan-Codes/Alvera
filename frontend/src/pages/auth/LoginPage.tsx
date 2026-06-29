import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { CircleAlert } from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthFooter } from "@/components/auth/AuthFooter";
import { AuthStatusScreen } from "@/components/auth/AuthStatusScreen";
import { AuthErrorBanner } from "@/components/auth/AuthErrorBanner";
import { LoginForm } from "@/components/forms/LoginForm";
import { useLoginMutation } from "@/hooks/mutations/useAuthMutations";
import { authService } from "@/services/auth.service";
import { ROUTES } from "@/utils/constants";
import { getAuthErrorText } from "@/utils/errors";
import { usePageMeta } from "@/hooks/usePageMeta";
import { Button } from "@/components/ui/button";
import { resolvePostAuthRoute } from "@/auth/resolvePostAuth";

export default function LoginPage() {
  usePageMeta("Sign In");
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const loginMutation = useLoginMutation();
  const [authError, setAuthError] = useState<string | null>(null);
  const isSessionExpired = params.get("reason") === "session-expired";

  const fromLocation = (location.state as {
    from?: { pathname?: string; search?: string; hash?: string };
  } | null)?.from;
  const from = fromLocation
    ? `${fromLocation.pathname ?? ""}${fromLocation.search ?? ""}${fromLocation.hash ?? ""}`
    : undefined;

  useEffect(() => {
    if (params.get("oauth") === "error") {
      setAuthError("We couldn't complete sign-in. Please try again.");
    }
  }, [params]);

  return (
    <AuthCard>
      {isSessionExpired ? (
        <AuthStatusScreen
          className="pb-2"
          icon={<CircleAlert className="h-6 w-6" aria-hidden="true" />}
          tone="error"
          title="Session ended"
          description="Please sign in again to continue."
        />
      ) : null}
      <AuthHeader
        title="Welcome back."
        description="Sign in to pick up where you left off."
      />

      <AuthErrorBanner error={authError} title="Couldn't sign you in" />

      <LoginForm
        isPending={loginMutation.isPending}
        onSubmit={async (values) => {
          setAuthError(null);
          try {
            const user = await loginMutation.mutateAsync(values);
            navigate(resolvePostAuthRoute(user, from), { replace: true });
          } catch (error) {
            setAuthError(getAuthErrorText(error, "login"));
          }
        }}
        onGoogle={async () => {
          setAuthError(null);
          try {
            authService.redirectToGoogleOAuth(from ?? ROUTES.home);
          } catch (error) {
            setAuthError(getAuthErrorText(error, "oauth"));
          }
        }}
      />

      <AuthFooter>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button type="button" variant="link" className="h-auto p-0" onClick={() => navigate(ROUTES.requestPasswordReset)}>
            Forgot password?
          </Button>
          <Button asChild variant="link" className="h-auto p-0">
            <Link to={ROUTES.loginOtp} state={location.state}>
              Use phone OTP
            </Link>
          </Button>
        </div>
      </AuthFooter>
    </AuthCard>
  );
}
