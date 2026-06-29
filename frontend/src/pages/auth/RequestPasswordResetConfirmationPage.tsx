import { useSearchParams } from "react-router";
import { Mail } from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthStatusScreen } from "@/components/auth/AuthStatusScreen";
import { ROUTES } from "@/utils/constants";
import { usePageMeta } from "@/hooks/usePageMeta";

export default function RequestPasswordResetConfirmationPage() {
  usePageMeta("Reset Link Sent");
  const [params] = useSearchParams();
  const maskedEmail = params.get("email")?.trim() ?? "your email";

  return (
    <AuthCard>
      <AuthStatusScreen
        icon={<Mail className="h-6 w-6" aria-hidden="true" />}
        title="Check your inbox."
        description={`We sent a reset link to ${maskedEmail} if that address is registered. Check your spam folder if you don't see it.`}
        primaryAction={{ label: "Back to sign in", to: ROUTES.login }}
        secondaryAction={{ label: "Try a different email", to: ROUTES.requestPasswordReset }}
      />
    </AuthCard>
  );
}
