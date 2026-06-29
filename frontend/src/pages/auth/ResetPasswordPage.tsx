import { useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthFooter } from "@/components/auth/AuthFooter";
import { AuthStatusScreen } from "@/components/auth/AuthStatusScreen";
import { ResetPasswordForm } from "@/components/forms/ResetPasswordForm";
import { useResetPasswordMutation } from "@/hooks/mutations/useAuthMutations";
import { ROUTES } from "@/utils/constants";
import { getErrorCode } from "@/utils/errors";
import { usePageMeta } from "@/hooks/usePageMeta";
import { Button } from "@/components/ui/button";
import { CircleX } from "lucide-react";

type ResetFailureStatus = "invalid" | "expired";

function getResetFailureStatus(error: unknown): ResetFailureStatus {
  const code = getErrorCode(error);
  if (code === "PASSWORD_RESET_TOKEN_EXPIRED") {
    return "expired";
  }
  return "invalid";
}

export default function ResetPasswordPage() {
  usePageMeta("Set New Password");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = useMemo(() => params.get("token") ?? "", [params]);
  const resetPasswordMutation = useResetPasswordMutation();

  return (
    <AuthCard>
      {token ? (
        <>
          <AuthHeader
            title="Set a new password."
            description="Choose something strong. You won't need to do this again."
          />
          <ResetPasswordForm
            isPending={resetPasswordMutation.isPending}
            onSubmit={async ({ newPassword }) => {
              try {
                await resetPasswordMutation.mutateAsync({ token, newPassword });
                navigate(`${ROUTES.resetPasswordResult}?status=success`, { replace: true });
              } catch (error) {
                navigate(`${ROUTES.resetPasswordResult}?status=${getResetFailureStatus(error)}`, {
                  replace: true,
                });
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
        </>
      ) : (
        <AuthStatusScreen
          icon={<CircleX className="h-6 w-6" aria-hidden="true" />}
          tone="error"
          title="Link unavailable"
          description="Open this page from the reset link in your email."
          primaryAction={{ label: "Request a new link", to: ROUTES.requestPasswordReset }}
          secondaryAction={{ label: "Back to sign in", to: ROUTES.login }}
        />
      )}
    </AuthCard>
  );
}
