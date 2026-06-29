import axios, { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from "axios";
import type { ApiEnvelope, AppApiError } from "@/types";
import { API_BASE_URL, REQUEST_TIMEOUT_MS } from "@/utils/constants";
import { toAppError } from "@/api/helpers";
import { pushApiErrorToast } from "@/utils/toast";
import { authSessionService } from "@/services/auth-session.service";
import { refreshSession } from "@/api/refreshSession";
import { getCsrfToken } from "@/utils/csrf";

interface RequestConfigWithRetry extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isAppApiError(value: unknown): value is AppApiError {
  return isRecord(value) && typeof value.message === "string";
}

function buildUnauthorizedError(): AppApiError {
  return {
    status: 401,
    code: "UNAUTHORIZED",
    message: "Unauthorized",
  };
}

function isAuthRoute(requestPath: string): boolean {
  const cleanPath = requestPath.split("?")[0];
  return cleanPath.includes("/auth/");
}

function shouldSuppressToast(headers: RequestConfigWithRetry["headers"] | undefined): boolean {
  if (!headers) return false;
  const value = AxiosHeaders.from(headers).get("X-Suppress-Error-Toast");
  return value === "true" || value === true;
}

function isReadRequest(method: string | undefined): boolean {
  const normalizedMethod = (method ?? "get").toLowerCase();
  return normalizedMethod === "get" || normalizedMethod === "head" || normalizedMethod === "options";
}

function shouldShowApiErrorToast(config: RequestConfigWithRetry | undefined): boolean {
  if (!config) return true;
  if (shouldSuppressToast(config.headers)) return false;
  return !isReadRequest(config.method);
}

const SESSION_REFRESH_ERROR_CODES = new Set([
  "ACCESS_TOKEN_EXPIRED",
  "ACCESS_TOKEN_INVALID",
  "ACCESS_TOKEN_MISSING",
  "SESSION_REVOKED",
]);

const REFRESH_FAILURE_TOAST_SUPPRESS_MS = 2000;

let suppressAuthToastsUntil = 0;

function shouldSuppressCascadeToast(error: AppApiError): boolean {
  if (Date.now() > suppressAuthToastsUntil) return false;
  return error.status === 401;
}

function canRefreshSession(status: number | undefined, error: AppApiError): boolean {
  if (status !== 401) return false;
  if (!error.code) return false;
  if (error.code === "SESSION_REVOKED") {
    authSessionService.clearSession("expired");
    return false;
  }
  if (!SESSION_REFRESH_ERROR_CODES.has(error.code)) return false;
  return true;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

apiClient.interceptors.request.use((config) => {
  const method = (config.method ?? "get").toUpperCase();
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const csrfToken = getCsrfToken();
    if (csrfToken) {
      const headers = AxiosHeaders.from(config.headers);
      headers.set("X-CSRF-Token", csrfToken);
      config.headers = headers;
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiEnvelope<unknown>>) => {
    const original = error.config as RequestConfigWithRetry | undefined;
    const status = error.response?.status;
    const requestPath = original?.url ?? "";
    const showToast = shouldShowApiErrorToast(original);
    const appError = toAppError(error);

    if (!original || !canRefreshSession(status, appError)) {
      if (showToast && !shouldSuppressCascadeToast(appError)) {
        pushApiErrorToast(appError);
      }
      return Promise.reject(appError);
    }

    if (isAuthRoute(requestPath)) {
      if (showToast && !shouldSuppressCascadeToast(appError)) {
        pushApiErrorToast(appError);
      }
      return Promise.reject(appError);
    }

    if (original._retry) {
      authSessionService.clearSession("expired");
      return Promise.reject(buildUnauthorizedError());
    }

    try {
      await refreshSession();
      original._retry = true;
      return apiClient(original);
    } catch (refreshError) {
      authSessionService.clearSession("expired");
      suppressAuthToastsUntil = Date.now() + REFRESH_FAILURE_TOAST_SUPPRESS_MS;
      const cascadedError = isAppApiError(refreshError)
        ? refreshError
        : buildUnauthorizedError();
      return Promise.reject(cascadedError);
    }
  }
);
