import { useMemo, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthErrorBanner } from "@/components/auth/AuthErrorBanner";
import { PhoneOtpForm } from "@/components/forms/PhoneOtpForm";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { getAuthErrorText } from "@/utils/errors";
import { ROUTES } from "@/utils/constants";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useMeQuery } from "@/hooks/queries/useAuthQueries";
import { useSendPhoneOtpMutation, useVerifyPhoneOtpMutation } from "@/hooks/mutations/useAuthMutations";
import { resolvePostAuthRoute } from "@/auth/resolvePostAuth";

export default function VerifyPhonePage() {
  usePageMeta("Verify Phone");
  const navigate = useNavigate();
  const location = useLocation();
  const { data, isLoading, isError } = useMeQuery();
  const sendOtpMutation = useSendPhoneOtpMutation();
  const verifyOtpMutation = useVerifyPhoneOtpMutation();
  const [errorText, setErrorText] = useState<string>("");
  const intendedRoute = useMemo(
    () => {
      const from = (location.state as {
        from?: { pathname?: string; search?: string; hash?: string };
      } | null)?.from;
      if (!from) return undefined;
      return `${from.pathname ?? ""}${from.search ?? ""}${from.hash ?? ""}`;
    },
    [location.state]
  );

  if (isLoading) {
    return <LoadingSpinner label="Loading verification state..." />;
  }

  if (isError || !data?.user) {
    return <Navigate to={ROUTES.login} replace />;
  }

  if (data.user.isPhoneVerified) {
    return <Navigate to={resolvePostAuthRoute(data.user, intendedRoute)} replace />;
  }

  const handleSendOtp = async (phone: string): Promise<void> => {
    setErrorText("");
    try {
      await sendOtpMutation.mutateAsync(phone);
    } catch (error) {
      setErrorText(getAuthErrorText(error, "verifyPhoneSendOtp"));
      throw error;
    }
  };

  return (
    <AuthCard>
      <AuthHeader
        title="Verify your phone."
        description="Get order updates by SMS and sign in faster next time."
      />

      <AuthErrorBanner error={errorText || null} title="Verification failed" />

      <PhoneOtpForm
        isOTPComplete={() => undefined}
        isSending={sendOtpMutation.isPending}
        isVerifying={verifyOtpMutation.isPending}
        onSendOtp={handleSendOtp}
        onResendOtp={handleSendOtp}
        onVerifyOtp={async (payload) => {
          setErrorText("");
          try {
            await verifyOtpMutation.mutateAsync(payload);
            navigate(
              resolvePostAuthRoute(
                {
                  ...data.user,
                  isPhoneVerified: true,
                },
                intendedRoute
              ),
              { replace: true }
            );
          } catch (error) {
            setErrorText(getAuthErrorText(error, "verifyPhoneOtp"));
            throw error;
          }
        }}
      />
    </AuthCard>
  );
}
