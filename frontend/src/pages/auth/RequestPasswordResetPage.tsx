import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthFooter } from "@/components/auth/AuthFooter";
import { AuthErrorBanner } from "@/components/auth/AuthErrorBanner";
import { RequestPasswordResetForm } from "@/components/forms/RequestPasswordResetForm";
import { useRequestPasswordResetMutation } from "@/hooks/mutations/useAuthMutations";
import { ROUTES } from "@/utils/constants";
import { getAuthErrorText } from "@/utils/errors";
import { usePageMeta } from "@/hooks/usePageMeta";
import { maskEmail } from "@/utils/format";
import { Button } from "@/components/ui/button";

export default function RequestPasswordResetPage() {
  usePageMeta("Forgot Password");
  const navigate = useNavigate();
  const requestResetMutation = useRequestPasswordResetMutation();
  const [authError, setAuthError] = useState<string | null>(null);

  return (
    <AuthCard>
      <AuthHeader
        title="Reset your password."
        description="Enter the email on your account and we'll send you a reset link."
      />
      <AuthErrorBanner error={authError} title="Couldn't send reset link" />
      <RequestPasswordResetForm
        isPending={requestResetMutation.isPending}
        onSubmit={async ({ email }) => {
          setAuthError(null);
          try {
            await requestResetMutation.mutateAsync(email);
            const query = new URLSearchParams({ email: maskEmail(email) }).toString();
            navigate(`${ROUTES.requestPasswordResetConfirmation}?${query}`, {
              replace: true,
            });
          } catch (error) {
            setAuthError(getAuthErrorText(error, "requestPasswordReset"));
            throw error;
          }
        }}
      />
      <AuthFooter>
        <p className="text-sm text-muted-foreground">
          Back to{" "}
          <Button asChild variant="link" className="h-auto p-0">
            <Link to={ROUTES.login}>sign in</Link>
          </Button>
        </p>
      </AuthFooter>
    </AuthCard>
  );
}
