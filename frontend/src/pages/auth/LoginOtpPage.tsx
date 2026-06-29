import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthFooter } from "@/components/auth/AuthFooter";
import { AuthErrorBanner } from "@/components/auth/AuthErrorBanner";
import { LoginOtpForm } from "@/components/forms/LoginOtpForm";
import {
  useLoginOtpMutation,
  useRequestLoginOtpMutation,
  useVerifyLoginOtpMutation,
} from "@/hooks/mutations/useAuthMutations";
import { resolvePostAuthRoute } from "@/auth/resolvePostAuth";
import { ROUTES } from "@/utils/constants";
import { getAuthErrorText } from "@/utils/errors";
import { usePageMeta } from "@/hooks/usePageMeta";
import { Button } from "@/components/ui/button";

export default function LoginOtpPage() {
  usePageMeta("Sign In with Code");
  const navigate = useNavigate();
  const location = useLocation();
  const requestOtpMutation = useRequestLoginOtpMutation();
  const verifyOtpMutation = useVerifyLoginOtpMutation();
  const loginOtpMutation = useLoginOtpMutation();
  const [errorText, setErrorText] = useState<string>("");

  const fromLocation = (location.state as {
    from?: { pathname?: string; search?: string; hash?: string };
  } | null)?.from;
  const from = fromLocation
    ? `${fromLocation.pathname ?? ""}${fromLocation.search ?? ""}${fromLocation.hash ?? ""}`
    : undefined;

  return (
    <AuthCard>
      <AuthHeader
        title="Sign in with a code."
        description="Enter your phone number and we'll text you a one-time code."
      />

      <AuthErrorBanner error={errorText || null} title="Couldn't sign you in" />

      <LoginOtpForm
        isOTPComplete={() => undefined}
        isRequesting={requestOtpMutation.isPending}
        isSubmitting={verifyOtpMutation.isPending || loginOtpMutation.isPending}
        onRequestOtp={async (phone) => {
          setErrorText("");
          try {
            await requestOtpMutation.mutateAsync(phone);
          } catch (error) {
            setErrorText(getAuthErrorText(error, "loginOtpRequest"));
            throw error;
          }
        }}
        onSubmit={async ({ phone, otp }) => {
          setErrorText("");
          try {
            const verified = await verifyOtpMutation.mutateAsync({ phone, otp });
            const user = await loginOtpMutation.mutateAsync({ phone, loginToken: verified.loginToken });
            navigate(resolvePostAuthRoute(user, from), { replace: true });
          } catch (error) {
            setErrorText(getAuthErrorText(error, "loginOtpVerify"));
            throw error;
          }
        }}
      />

      <AuthFooter>
        <p className="text-sm text-muted-foreground">
          Prefer password login?{" "}
          <Button asChild variant="link" className="h-auto p-0">
            <Link to={ROUTES.login} state={location.state}>
              Back to sign in
            </Link>
          </Button>
        </p>
      </AuthFooter>
    </AuthCard>
  );
}
