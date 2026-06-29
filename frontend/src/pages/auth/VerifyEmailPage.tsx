import { useEffect, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { authApi } from "@/api/auth.api";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthStatusScreen } from "@/components/auth/AuthStatusScreen";
import { ROUTES } from "@/utils/constants";
import { getErrorCode } from "@/utils/errors";
import { usePageMeta } from "@/hooks/usePageMeta";
import { queryKeys } from "@/utils/queryKeys";

type VerifyResultStatus = "success" | "expired" | "invalid";

function getStatusFromError(error: unknown): VerifyResultStatus {
  if (getErrorCode(error) === "EMAIL_TOKEN_EXPIRED") return "expired";
  return "invalid";
}

export default function VerifyEmailPage() {
  usePageMeta("Verify Email");
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const hasExecutedRef = useRef(false);

  const token = useMemo(() => params.get("token")?.trim() ?? "", [params]);
  const email = useMemo(() => params.get("email")?.trim() ?? "", [params]);

  useEffect(() => {
    if (hasExecutedRef.current) return;
    hasExecutedRef.current = true;

    const redirectToAccount = (status: VerifyResultStatus) => {
      const resultParams = new URLSearchParams({ emailStatus: status });
      if (email) {
        resultParams.set("email", email);
      }
      navigate(`${ROUTES.verifyAccount}?${resultParams.toString()}`, { replace: true });
    };

    if (!token) {
      redirectToAccount("invalid");
      return;
    }

    const cleanParams = new URLSearchParams();
    if (email) {
      cleanParams.set("email", email);
    }
    const cleanQuery = cleanParams.toString();
    window.history.replaceState(
      {},
      document.title,
      cleanQuery ? `${window.location.pathname}?${cleanQuery}` : window.location.pathname
    );

    void authApi
      .verifyEmail({ token })
      .then(async () => {
        await queryClient.invalidateQueries({ queryKey: queryKeys.auth.all });
        redirectToAccount("success");
      })
      .catch((error: unknown) => {
        redirectToAccount(getStatusFromError(error));
      });
  }, [email, navigate, queryClient, token]);

  return (
    <AuthCard>
      <AuthStatusScreen
        icon={<Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />}
        title="Verifying your email"
        description="Just a moment..."
        tone="default"
      />
    </AuthCard>
  );
}
