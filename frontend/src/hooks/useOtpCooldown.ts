import { useCallback, useEffect, useState } from "react";

export function useOtpCooldown(resendCooldownMs = 30_000) {
  const [resendCountdown, setResendCountdown] = useState(0);
  const [isResendPending, setIsResendPending] = useState(false);

  useEffect(() => {
    if (resendCountdown <= 0) return;
    const timerId = window.setTimeout(() => {
      setResendCountdown((previous) => Math.max(0, previous - 1));
    }, 1000);
    return () => window.clearTimeout(timerId);
  }, [resendCountdown]);

  const startCooldown = useCallback(() => {
    setResendCountdown(Math.ceil(resendCooldownMs / 1000));
  }, [resendCooldownMs]);

  const resetCooldown = useCallback(() => {
    setResendCountdown(0);
    setIsResendPending(false);
  }, []);

  const runResend = useCallback(
    async (action: () => Promise<void>): Promise<boolean> => {
      if (resendCountdown > 0 || isResendPending) return false;
      setIsResendPending(true);
      try {
        await action();
        startCooldown();
        return true;
      } finally {
        setIsResendPending(false);
      }
    },
    [isResendPending, resendCountdown, startCooldown]
  );

  return {
    resendCountdown,
    isResendPending,
    startCooldown,
    resetCooldown,
    runResend,
  };
}
