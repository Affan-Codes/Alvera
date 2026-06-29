import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router";
import { motion } from "framer-motion";
import { CircleAlert, CircleCheck, ShieldAlert } from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthFooter } from "@/components/auth/AuthFooter";
import { AuthErrorBanner as VerificationErrorBanner } from "@/components/auth/AuthErrorBanner";
import { AuthStatusScreen } from "@/components/auth/AuthStatusScreen";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/utils/constants";
import { useMeQuery } from "@/hooks/queries/useAuthQueries";
import { resolvePostAuthRoute } from "@/auth/resolvePostAuth";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useResendVerificationMutation } from "@/hooks/mutations/useAuthMutations";
import { getAuthErrorText } from "@/utils/errors";
import { AUTH_SPRING } from "@/utils/motion";

type EmailStatus = "success" | "expired" | "invalid" | null;
const RESEND_COOLDOWN_SECONDS = 45;

function normalizeEmailStatus(status: string | null): EmailStatus {
  if (status === "success" || status === "expired" || status === "invalid") return status;
  return null;
}

export default function VerifyAccountPage() {
  usePageMeta("Verify Account");
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const { data, isLoading, isError } = useMeQuery();
  const resendMutation = useResendVerificationMutation();
  const [feedback, setFeedback] = useState<{ tone: "default" | "destructive"; text: string } | null>(
    null
  );
  const [resendCooldown, setResendCooldown] = useState(0);

  const emailStatus = normalizeEmailStatus(params.get("emailStatus"));
  const [redirectCountdown, setRedirectCountdown] = useState(
    emailStatus === "success" ? 3 : 0
  );
  const intendedFrom = (location.state as {
    from?: { pathname?: string; search?: string; hash?: string };
  } | null)?.from;
  const intendedRoute = intendedFrom
    ? `${intendedFrom.pathname ?? ""}${intendedFrom.search ?? ""}${intendedFrom.hash ?? ""}`
    : undefined;
  const user = data?.user ?? null;
  const effectiveEmailVerified = user
    ? user.isEmailVerified || emailStatus === "success"
    : emailStatus === "success";
  const missingEmail = user ? !effectiveEmailVerified : false;
  const missingPhone = user ? !user.isPhoneVerified : false;
  const hasAccess = user ? effectiveEmailVerified || user.isPhoneVerified : false;
  const destination = user ? resolvePostAuthRoute(user, intendedRoute) : ROUTES.login;
  const verificationDescription =
    missingEmail && missingPhone
      ? "Verify your email or phone to get started. You can add the second one later."
      : missingEmail
        ? "Your phone is verified. Add your email to complete your account setup."
        : "Your email is verified. Add your phone for order updates and faster sign-in.";

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((current) => Math.max(0, current - 1));
    }, 1000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [resendCooldown]);

  useEffect(() => {
    if (emailStatus !== "success") return;
    if (data?.user || (!isError && data !== undefined)) return;
    if (redirectCountdown <= 0) {
      navigate(ROUTES.login, { replace: true });
      return;
    }

    const timer = window.setTimeout(() => {
      setRedirectCountdown((c) => Math.max(0, c - 1));
    }, 1000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [emailStatus, redirectCountdown, isError, data, navigate]);

  useEffect(() => {
    if (emailStatus !== "success" || !data?.user) return;
    if (!hasAccess) return;
    const timer = window.setTimeout(() => {
      navigate(destination, { replace: true });
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [emailStatus, data, hasAccess, destination, navigate]);

  if (isLoading) {
    return <LoadingSpinner label="Checking account status..." />;
  }

  if (isError || !user) {
    if (!emailStatus) {
      return <Navigate to={ROUTES.login} replace />;
    }

    const statusConfig =
      emailStatus === "success"
        ? {
            tone: "success" as const,
            title: "Email verified",
            description:
              redirectCountdown > 0
                ? "You're all set. Taking you to sign in..."
                : "Redirecting...",
          }
        : emailStatus === "expired"
          ? {
              tone: "error" as const,
              title: "Link expired",
              description: "This verification link has expired. Sign in to request a new one.",
            }
          : {
              tone: "error" as const,
              title: "Link invalid",
              description: "This verification link is invalid. Sign in to request a new one.",
            };

    return (
      <AuthCard>
        <AuthStatusScreen
          icon={
            emailStatus === "success" ? (
              <CircleCheck className="h-6 w-6" aria-hidden="true" />
            ) : (
              <CircleAlert className="h-6 w-6" aria-hidden="true" />
            )
          }
          tone={statusConfig.tone}
          title={statusConfig.title}
          description={statusConfig.description}
          primaryAction={{ label: "Sign in", to: ROUTES.login }}
          secondaryAction={{ label: "Create account", to: ROUTES.register }}
        />
      </AuthCard>
    );
  }

  if (!emailStatus && !missingEmail && !missingPhone) {
    return <Navigate to={destination} replace />;
  }

  if (emailStatus === "success" && hasAccess) {
    return (
      <AuthCard>
        <AuthStatusScreen
          icon={<CircleCheck className="h-6 w-6" aria-hidden="true" />}
          tone="success"
          title="You're verified."
          description="Let's go shopping."
          primaryAction={{ label: "Start shopping", to: destination }}
          secondaryAction={
            missingPhone ? { label: "Verify phone too", to: ROUTES.verifyPhone } : undefined
          }
        />
      </AuthCard>
    );
  }

  return (
    <AuthCard>
      <div className="space-y-3">
        <motion.span
          className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary)]"
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={AUTH_SPRING}
        >
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </motion.span>
        <AuthHeader
          title="Almost there."
          description={verificationDescription}
        />
      </div>

      <VerificationErrorBanner
        error={
          emailStatus === "expired"
            ? "This verification link has expired. Request a new one below."
            : emailStatus === "invalid"
              ? "This verification link isn't valid. Request a new one below."
              : feedback?.tone === "destructive"
                ? feedback.text
                : null
        }
        title={
          emailStatus === "expired"
            ? "Link expired"
            : emailStatus === "invalid"
              ? "Link invalid"
              : "Couldn't send"
        }
      />
      {feedback?.tone === "default" ? (
        <p className="rounded-xl border border-[var(--color-border-success)] bg-[var(--color-state-success-subtle)] px-4 py-3 text-sm font-medium text-[var(--color-state-success)]">
          {feedback.text}
        </p>
      ) : null}

      <div className="space-y-3">
        {missingEmail ? (
          <>
            <Button
              className="h-11 w-full"
              onClick={() => {
                const nextParams = new URLSearchParams({ email: user.email });
                navigate(`${ROUTES.verifyEmailPending}?${nextParams.toString()}`, { replace: true });
              }}
            >
              Verify email
            </Button>
            <Button
              className="h-11 w-full"
              variant="outline"
              disabled={resendMutation.isPending || resendCooldown > 0}
              onClick={() => {
                if (resendCooldown > 0) return;
                setFeedback(null);
                void resendMutation
                  .mutateAsync(user.email)
                  .then(() => {
                    setResendCooldown(RESEND_COOLDOWN_SECONDS);
                    setFeedback({
                      tone: "default",
                      text: "Check your inbox for a new link.",
                    });
                  })
                  .catch((error) => {
                    setFeedback({
                      tone: "destructive",
                      text: getAuthErrorText(error, "resendVerification"),
                    });
                  });
              }}
            >
              {resendMutation.isPending
                ? "Sending..."
                : resendCooldown > 0
                  ? `Resend in ${resendCooldown}s`
                  : "Resend link"}
            </Button>
          </>
        ) : null}

        {missingPhone ? (
          <Button
            className="h-11 w-full"
            variant={missingEmail ? "secondary" : "default"}
            onClick={() => navigate(ROUTES.verifyPhone, { replace: true })}
          >
            Verify phone
          </Button>
        ) : null}

        {hasAccess ? (
          <Button asChild className="h-11 w-full" variant="outline">
            <Link to={destination}>Start shopping</Link>
          </Button>
        ) : null}
      </div>

      <AuthFooter>
        <Button asChild variant="link" className="h-auto p-0">
          <Link to={ROUTES.login}>Back to sign in</Link>
        </Button>
      </AuthFooter>
    </AuthCard>
  );
}
