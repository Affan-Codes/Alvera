import { CircleAlert } from "lucide-react";
import { useSearchParams } from "react-router";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthStatusScreen } from "@/components/auth/AuthStatusScreen";
import { usePageMeta } from "@/hooks/usePageMeta";
import { ROUTES } from "@/utils/constants";

interface OAuthErrorContent {
  title: string;
  message: string;
}

function getOAuthErrorContent(errorCode: string | null): OAuthErrorContent {
  switch (errorCode) {
    case "access_denied":
      return {
        title: "Sign-in cancelled",
        message: "You cancelled Google sign-in. Try again or use your email instead.",
      };
    case "state_expired":
      return {
        title: "Session timed out",
        message: "Your sign-in session expired. Please start again.",
      };
    case "state_used":
      return {
        title: "Session already used",
        message: "This sign-in attempt was already completed. Please start again.",
      };
    case "invalid_request":
    case "state_invalid":
      return {
        title: "Something went wrong",
        message: "This sign-in link isn't valid. Please start again.",
      };
    case "account_exists":
      return {
        title: "Account already exists",
        message: "An account with this email already exists. Try signing in instead.",
      };
    case "email_not_verified":
      return {
        title: "Google email not verified",
        message: "Please verify your Google account email and try again.",
      };
    case "provider_error":
    case "provider_unavailable":
      return {
        title: "Google is unavailable",
        message: "Google sign-in isn't available right now. Try again in a moment.",
      };
    case "unauthorized_client":
      return {
        title: "Configuration error",
        message: "There's a sign-in configuration issue. Please contact support.",
      };
    default:
      return {
        title: "Sign-in failed",
        message: "Something went wrong. Please try again.",
      };
  }
}

export default function GoogleOAuthErrorPage() {
  usePageMeta("Google Sign-In Error");
  const [params] = useSearchParams();
  const errorCode = params.get("error");
  const content = getOAuthErrorContent(errorCode);

  return (
    <AuthCard>
      <AuthStatusScreen
        icon={<CircleAlert className="h-6 w-6" aria-hidden="true" />}
        tone="error"
        title={content.title}
        description={content.message}
        primaryAction={{ label: "Try again", to: ROUTES.login }}
        secondaryAction={{ label: "Go to store", to: ROUTES.home }}
      />
    </AuthCard>
  );
}
