import type {
  ApiEnvelope,
  AuthResponse,
  LoginOtpPayload,
  LoginPayload,
  RegisterResponse,
  RequestLoginOtpPayload,
  RequestPasswordResetPayload,
  ResendVerificationPayload,
  ResetPasswordPayload,
  PhoneOtpSendPayload,
  PhoneOtpVerifyPayload,
  RegisterPayload,
  VerifyLoginOtpPayload,
  VerifyLoginOtpResponse,
  VerifyEmailPayload,
} from '@/types';
import { apiClient } from '@/api/axios';
import { unwrapEnvelope } from '@/api/helpers';

const AUTH_ERROR_TOAST_SUPPRESSED_CONFIG = {
  headers: {
    'X-Suppress-Error-Toast': 'true',
  },
};

export const authApi = {
  async register(payload: RegisterPayload): Promise<RegisterResponse> {
    const response = await apiClient.post<ApiEnvelope<RegisterResponse>>(
      '/auth/register',
      payload,
      AUTH_ERROR_TOAST_SUPPRESSED_CONFIG
    );
    return unwrapEnvelope(response.data);
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    const response = await apiClient.post<ApiEnvelope<AuthResponse>>(
      '/auth/login',
      payload,
      AUTH_ERROR_TOAST_SUPPRESSED_CONFIG
    );
    return unwrapEnvelope(response.data);
  },

  async logout(): Promise<{ message: string }> {
    const response = await apiClient.post<ApiEnvelope<{ message: string }>>(
      '/auth/logout',
      undefined,
      AUTH_ERROR_TOAST_SUPPRESSED_CONFIG
    );
    return unwrapEnvelope(response.data);
  },

  async me(): Promise<{ user: AuthResponse['user'] }> {
    const response = await apiClient.get<ApiEnvelope<{ user: AuthResponse['user'] }>>(
      '/auth/me',
      AUTH_ERROR_TOAST_SUPPRESSED_CONFIG
    );
    return unwrapEnvelope(response.data);
  },

  async refresh(): Promise<{ message: string }> {
    const response = await apiClient.post<ApiEnvelope<{ message: string }>>(
      '/auth/refresh',
      undefined,
      AUTH_ERROR_TOAST_SUPPRESSED_CONFIG
    );
    return unwrapEnvelope(response.data);
  },

  async verifyEmail(payload: VerifyEmailPayload): Promise<{ message: string }> {
    const response = await apiClient.post<ApiEnvelope<{ message: string }>>(
      '/auth/verify-email',
      payload,
      AUTH_ERROR_TOAST_SUPPRESSED_CONFIG
    );
    return unwrapEnvelope(response.data);
  },

  async resendVerification(payload: ResendVerificationPayload): Promise<{ message: string }> {
    const response = await apiClient.post<ApiEnvelope<{ message: string }>>(
      '/auth/resend-verification',
      payload,
      AUTH_ERROR_TOAST_SUPPRESSED_CONFIG
    );
    return unwrapEnvelope(response.data);
  },

  async requestPasswordReset(payload: RequestPasswordResetPayload): Promise<{ message: string }> {
    const response = await apiClient.post<ApiEnvelope<{ message: string }>>(
      '/auth/request-password-reset',
      payload,
      AUTH_ERROR_TOAST_SUPPRESSED_CONFIG
    );
    return unwrapEnvelope(response.data);
  },

  async resetPassword(payload: ResetPasswordPayload): Promise<{ message: string }> {
    const response = await apiClient.post<ApiEnvelope<{ message: string }>>(
      '/auth/reset-password',
      payload,
      AUTH_ERROR_TOAST_SUPPRESSED_CONFIG
    );
    return unwrapEnvelope(response.data);
  },

  async requestLoginOtp(payload: RequestLoginOtpPayload): Promise<{ message: string }> {
    const response = await apiClient.post<ApiEnvelope<{ message: string }>>(
      '/auth/request-otp',
      payload,
      AUTH_ERROR_TOAST_SUPPRESSED_CONFIG
    );
    return unwrapEnvelope(response.data);
  },

  async verifyLoginOtp(payload: VerifyLoginOtpPayload): Promise<VerifyLoginOtpResponse> {
    const response = await apiClient.post<ApiEnvelope<VerifyLoginOtpResponse>>(
      '/auth/verify-otp',
      payload,
      AUTH_ERROR_TOAST_SUPPRESSED_CONFIG
    );
    return unwrapEnvelope(response.data);
  },

  async loginOtp(payload: LoginOtpPayload): Promise<AuthResponse> {
    const response = await apiClient.post<ApiEnvelope<AuthResponse>>(
      '/auth/login-otp',
      payload,
      AUTH_ERROR_TOAST_SUPPRESSED_CONFIG
    );
    return unwrapEnvelope(response.data);
  },

  async sendPhoneOtp(payload: PhoneOtpSendPayload): Promise<{ message: string }> {
    const response = await apiClient.post<ApiEnvelope<{ message: string }>>(
      '/auth/phone/send-otp',
      payload,
      AUTH_ERROR_TOAST_SUPPRESSED_CONFIG
    );
    return unwrapEnvelope(response.data);
  },

  async verifyPhoneOtp(payload: PhoneOtpVerifyPayload): Promise<{ message: string }> {
    const response = await apiClient.post<ApiEnvelope<{ message: string }>>(
      '/auth/phone/verify-otp',
      payload,
      AUTH_ERROR_TOAST_SUPPRESSED_CONFIG
    );
    return unwrapEnvelope(response.data);
  },
};
