import { useUiStore, type ToastTone } from "@/state/ui.store";
import type { AppApiError } from "@/types";

interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
  durationMs?: number;
}

function pushToast({
  title,
  description,
  tone = "info",
  durationMs = 4000,
}: ToastInput): void {
  useUiStore.getState().pushToast({
    title,
    description,
    tone,
    durationMs,
  });
}

export const toast = {
  success: (title: string, description?: string) =>
    pushToast({ title, description, tone: "success" }),
  error: (title: string, description?: string) =>
    pushToast({ title, description, tone: "error", durationMs: 5200 }),
  warning: (title: string, description?: string) =>
    pushToast({ title, description, tone: "warning" }),
  info: (title: string, description?: string) =>
    pushToast({ title, description, tone: "info" }),
};

function toToastMessage(error: AppApiError): { title: string; description?: string } {
  const code = error.code ?? "UNKNOWN";
  if (code === "VALIDATION_ERROR") {
    return {
      title: "Please check your input",
      description: "Review the highlighted fields and try again.",
    };
  }
  if (code === "CONFLICT") {
    return {
      title: "Request conflict",
      description: "This action conflicts with existing data.",
    };
  }
  if (code === "UNAUTHORIZED") {
    return {
      title: "Session required",
      description: "Please sign in to continue.",
    };
  }
  if (
    code === "ACCESS_TOKEN_EXPIRED" ||
    code === "ACCESS_TOKEN_INVALID" ||
    code === "REFRESH_TOKEN_EXPIRED" ||
    code === "REFRESH_TOKEN_INVALID"
  ) {
    return {
      title: "Session expired",
      description: "Please sign in again to continue.",
    };
  }
  if (code === "REFRESH_TOKEN_REUSE_DETECTED") {
    return {
      title: "Session secured",
      description: "We signed you out for security. Please sign in again.",
    };
  }
  if (code === "FORBIDDEN") {
    return {
      title: "Not permitted",
      description: "You do not have permission for this action.",
    };
  }
  if (code === "RATE_LIMIT_EXCEEDED") {
    return {
      title: "Too many requests",
      description: "Please wait a moment and retry.",
    };
  }
  return {
    title: "Action failed",
    description: "Please try again in a moment.",
  };
}

export function pushApiErrorToast(error: AppApiError): void {
  const toastMessage = toToastMessage(error);
  toast.error(toastMessage.title, toastMessage.description);
}
