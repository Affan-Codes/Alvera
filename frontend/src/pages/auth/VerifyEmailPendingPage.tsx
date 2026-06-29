import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { motion } from "framer-motion";
import { MailCheck } from "lucide-react";
import { useResendVerificationMutation } from "@/hooks/mutations/useAuthMutations";
import { usePageMeta } from "@/hooks/usePageMeta";
import { ROUTES } from "@/utils/constants";
import { getAuthErrorText } from "@/utils/errors";
import { maskEmail } from "@/utils/format";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { AuthFooter } from "@/components/auth/AuthFooter";
import { AuthButtonMotion } from "@/components/auth/AuthButtonMotion";
import { AuthErrorBanner } from "@/components/auth/AuthErrorBanner";
import { Button } from "@/components/ui/button";
import { AUTH_SPRING } from "@/utils/motion";

const RESEND_COOLDOWN_SECONDS = 45;

export default function VerifyEmailPendingPage() {
  usePageMeta("Verify Your Email");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const resendMutation = useResendVerificationMutation();

  const storedEmail = useMemo(() => params.get("email")?.trim() ?? "", [params]);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [feedback, setFeedback] = useState<{ message: string; isError: boolean } | null>(null);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timerId = window.setTimeout(() => {
      setCooldownSeconds((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearTimeout(timerId);
  }, [cooldownSeconds]);

  // If there is no stored email at all, redirect back to register
  useEffect(() => {
    if (!storedEmail) {
      navigate(ROUTES.register, { replace: true });
    }
  }, [storedEmail, navigate]);

  const maskedDisplay = storedEmail ? maskEmail(storedEmail) : "your email";

  const handleResend = async () => {
    if (!storedEmail || resendMutation.isPending || cooldownSeconds > 0) return;
    setFeedback(null);
    try {
      await resendMutation.mutateAsync(storedEmail);
      setFeedback({ isError: false, message: "A fresh link is on its way." });
      setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
    } catch (error) {
      setFeedback({
        isError: true,
        message: getAuthErrorText(error, "resendVerification"),
      });
    }
  };

  return (
    <AuthCard>
      <div className="space-y-3">
        <motion.span
          className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary)]"
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={AUTH_SPRING}
        >
          <MailCheck className="h-6 w-6" aria-hidden="true" />
        </motion.span>
        <AuthHeader
          title="Check your inbox."
          description={`We sent a verification link to ${maskedDisplay}. Tap it to activate your account.`}
        />
      </div>

      <AuthErrorBanner
        error={feedback?.isError ? feedback.message : null}
        title="Couldn't resend"
      />
      {feedback && !feedback.isError ? (
        <p className="rounded-xl border border-[var(--color-border-success)] bg-[var(--color-state-success-subtle)] px-4 py-3 text-sm font-medium text-[var(--color-state-success)]">
          {feedback.message}
        </p>
      ) : null}

      <div className="space-y-3">
        <AuthButtonMotion
          className="w-full"
          disabled={resendMutation.isPending || cooldownSeconds > 0}
        >
          <Button
            type="button"
            className="h-11 w-full"
            disabled={resendMutation.isPending || cooldownSeconds > 0}
            onClick={() => void handleResend()}
            aria-live="polite"
          >
            {resendMutation.isPending
              ? "Sending..."
              : cooldownSeconds > 0
                ? `Resend in ${cooldownSeconds}s`
                : "Resend link"}
          </Button>
        </AuthButtonMotion>
        <p className="text-center text-xs text-muted-foreground">
          {cooldownSeconds > 0
            ? `You can request another link in ${cooldownSeconds}s.`
            : "Didn't get it? Request a new link above."}
        </p>
      </div>

      <AuthFooter>
        <div className="flex items-center justify-between gap-2">
          <Button asChild variant="link" className="h-auto p-0">
            <Link to={ROUTES.login}>Back to sign in</Link>
          </Button>
          <Button asChild variant="link" className="h-auto p-0">
            <Link to={ROUTES.register}>Create new account</Link>
          </Button>
        </div>
      </AuthFooter>
    </AuthCard>
  );
}
