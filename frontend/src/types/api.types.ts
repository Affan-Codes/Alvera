export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
  meta?: Record<string, string | number | boolean>;
}

export interface ApiErrorEnvelope {
  success: false;
  error: ApiErrorPayload;
  meta?: Record<string, string | number | boolean>;
}

export type ApiEnvelope<T> = ApiSuccessEnvelope<T> | ApiErrorEnvelope;

export type AppApiError = {
  status?: number;
  code?: string;
  message: string;
  details?: unknown;
};
