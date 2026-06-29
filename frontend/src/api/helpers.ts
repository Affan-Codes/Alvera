import type { AxiosError } from "axios";
import type { ApiEnvelope, AppApiError } from "@/types";

export function unwrapEnvelope<T>(envelope: ApiEnvelope<T>): T {
  if (!envelope.success) {
    throw {
      message: envelope.error.message,
      code: envelope.error.code,
      details: envelope.error.details,
    } satisfies AppApiError;
  }
  return envelope.data;
}

export function toAppError(error: unknown): AppApiError {
  const axiosError = error as AxiosError<ApiEnvelope<unknown>>;
  const payload = axiosError.response?.data;

  if (payload && !payload.success) {
    return {
      status: axiosError.response?.status,
      message: payload.error.message,
      code: payload.error.code,
      details: payload.error.details,
    };
  }

  return {
    status: axiosError.response?.status,
    message: axiosError.message || "Request failed",
  };
}
