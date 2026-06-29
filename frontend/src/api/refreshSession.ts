import axios, { AxiosHeaders } from "axios";
import type { ApiEnvelope } from "@/types";
import { API_BASE_URL, REQUEST_TIMEOUT_MS } from "@/utils/constants";
import { unwrapEnvelope } from "@/api/helpers";
import { authSessionService } from "@/services/auth-session.service";
import { getCsrfToken } from "@/utils/csrf";

const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

refreshClient.interceptors.request.use((config) => {
  const csrfToken = getCsrfToken();
  if (csrfToken) {
    const headers = AxiosHeaders.from(config.headers);
    headers.set("X-CSRF-Token", csrfToken);
    config.headers = headers;
  }
  return config;
});

let refreshSessionInFlight: Promise<void> | null = null;

export async function refreshSession(): Promise<void> {
  if (!refreshSessionInFlight) {
    refreshSessionInFlight = refreshClient
      .post<ApiEnvelope<{ message: string }>>("/auth/refresh")
      .then((response) => {
        void unwrapEnvelope(response.data);
        authSessionService.markSessionEstablished();
      })
      .finally(() => {
        refreshSessionInFlight = null;
      });
  }

  await refreshSessionInFlight;
}
