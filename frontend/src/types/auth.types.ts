import type {
  BackendAuthUser,
} from "@/types/backend-contracts";

export type AuthUser = BackendAuthUser;

export interface AuthResponse {
  user: AuthUser;
}

export interface RegisterResponse {
  message: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
}

export interface VerifyEmailPayload {
  token: string;
}

export interface PhoneOtpSendPayload {
  phone: string;
}

export interface PhoneOtpVerifyPayload {
  phone: string;
  otp: string;
}

export interface RequestPasswordResetPayload {
  email: string;
}

export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
}

export interface RequestLoginOtpPayload {
  phone: string;
}

export interface VerifyLoginOtpPayload {
  phone: string;
  otp: string;
}

export interface VerifyLoginOtpResponse {
  loginToken: string;
  expiresInSeconds: number;
}

export interface LoginOtpPayload {
  phone: string;
  loginToken: string;
}

export interface ResendVerificationPayload {
  email: string;
}
