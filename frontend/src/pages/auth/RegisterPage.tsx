import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthErrorBanner } from "@/components/auth/AuthErrorBanner";
import { RegisterForm } from "@/components/forms/RegisterForm";
import { useRegisterMutation } from "@/hooks/mutations/useAuthMutations";
import { authService } from "@/services/auth.service";
import { ROUTES } from "@/utils/constants";
import { getAuthErrorText } from "@/utils/errors";
import { usePageMeta } from "@/hooks/usePageMeta";

export default function RegisterPage() {
  usePageMeta("Create Account");
  const navigate = useNavigate();
  const location = useLocation();
  const registerMutation = useRegisterMutation();
  const [authError, setAuthError] = useState<string | null>(null);
  const fromLocation = (location.state as {
    from?: { pathname?: string; search?: string; hash?: string };
  } | null)?.from;
  const from = fromLocation
    ? `${fromLocation.pathname ?? ""}${fromLocation.search ?? ""}${fromLocation.hash ?? ""}`
    : undefined;

  return (
    <AuthCard>
      <AuthHeader
        title="Welcome to Aaysha."
        description="Create your account and start shopping curated fashion made for you."
      />
      <AuthErrorBanner error={authError} title="Couldn't create your account" />
      <RegisterForm
        isPending={registerMutation.isPending}
        onSubmit={async (payload) => {
          setAuthError(null);
          try {
            await registerMutation.mutateAsync(payload);
            const params = new URLSearchParams({
              email: payload.email.trim().toLowerCase(),
            });
            navigate(`${ROUTES.verifyEmailPending}?${params.toString()}`, { replace: true });
          } catch (error) {
            setAuthError(getAuthErrorText(error, "register"));
            throw error;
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
    </AuthCard>
  );
}
