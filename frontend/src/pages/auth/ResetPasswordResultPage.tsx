import { useSearchParams } from "react-router";
import { CheckCircle2, CircleX } from "lucide-react";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthStatusScreen } from "@/components/auth/AuthStatusScreen";
import { ROUTES } from "@/utils/constants";
import { usePageMeta } from "@/hooks/usePageMeta";

type ResetStatus = "success" | "invalid" | "expired";

function normalizeStatus(status: string | null): ResetStatus {
  if (status === "success") return "success";
  if (status === "expired") return "expired";
  return "invalid";
}

export default function ResetPasswordResultPage() {
  usePageMeta("Password Reset");
  const [params] = useSearchParams();
  const status = normalizeStatus(params.get("status"));

  const stateConfig: Record<
    ResetStatus,
    {
      title: string;
      body: string;
      tone: "success" | "error";
      icon: typeof CheckCircle2;
    }
  > = {
    success: {
      title: "Password updated",
      body: "You're all set. Sign in to get back to it.",
      tone: "success",
      icon: CheckCircle2,
    },
    expired: {
      title: "Reset link expired",
      body: "This reset link has expired. Request a new one to continue.",
      tone: "error",
      icon: CircleX,
    },
    invalid: {
      title: "Reset link invalid",
      body: "This reset link is invalid. Request a new one to continue.",
      tone: "error",
      icon: CircleX,
    },
  };

  const config = stateConfig[status];
  const Icon = config.icon;

  return (
    <AuthCard>
      <AuthStatusScreen
        icon={<Icon className="h-6 w-6" aria-hidden="true" />}
        tone={config.tone}
        title={config.title}
        description={config.body}
        primaryAction={{ label: "Sign in", to: ROUTES.login }}
        secondaryAction={{ label: "Request a new link", to: ROUTES.requestPasswordReset }}
      />
    </AuthCard>
  );
}
