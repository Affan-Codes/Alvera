export type AuthErrorContext =
  | "login"
  | "register"
  | "oauth"
  | "verifyEmail"
  | "resendVerification"
  | "verifyPhoneSendOtp"
  | "verifyPhoneOtp"
  | "loginOtpRequest"
  | "loginOtpVerify"
  | "requestPasswordReset"
  | "resetPassword"
  | "generic";

const AUTH_ERROR_FALLBACKS: Record<AuthErrorContext, string> = {
  login: "Incorrect email or password.",
  register: "We couldn't create your account. Please try again.",
  oauth: "We couldn't complete sign-in. Please try again.",
  verifyEmail: "We couldn't verify this link. Please request a new one.",
  resendVerification: "We couldn't send a new email right now. Please try again.",
  verifyPhoneSendOtp: "We couldn't send a verification code right now.",
  verifyPhoneOtp: "The verification code is incorrect or expired.",
  loginOtpRequest: "We couldn't send a sign-in code right now.",
  loginOtpVerify: "The sign-in code is incorrect or expired.",
  requestPasswordReset: "We couldn't send a reset link right now. Please try again.",
  resetPassword: "We couldn't update your password. Please try again.",
  generic: "Something went wrong. Please try again.",
};

const AUTH_CODE_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: "Incorrect email or password.",
  EMAIL_TOKEN_EXPIRED: "Verification link has expired. Request a new one.",
  EMAIL_TOKEN_INVALID: "This verification link is invalid.",
  PASSWORD_RESET_TOKEN_EXPIRED: "This reset link has expired. Request a new one.",
  PASSWORD_RESET_TOKEN_INVALID: "This reset link is invalid.",
  OTP_INVALID: "The verification code is incorrect.",
  OTP_INVALID_OR_EXPIRED: "The verification code is incorrect or expired.",
  OTP_ATTEMPTS_EXCEEDED: "Too many incorrect codes. Request a new code and try again.",
  OTP_RESEND_COOLDOWN: "Please wait before requesting another code.",
  PHONE_ALREADY_IN_USE: "This phone number is already linked to another account.",
  OAUTH_STATE_INVALID: "We couldn't complete sign-in. Please try again.",
  OAUTH_STATE_ALREADY_USED: "This sign-in request has already been used. Please try again.",
  OAUTH_STATE_EXPIRED: "This sign-in request has expired. Please try again.",
  ACCESS_TOKEN_EXPIRED: "Your session has expired. Please sign in again.",
  ACCESS_TOKEN_INVALID: "Your session is no longer valid. Please sign in again.",
  ACCESS_TOKEN_MISSING: "Please sign in to continue.",
  REFRESH_TOKEN_EXPIRED: "Your session has expired. Please sign in again.",
  REFRESH_TOKEN_INVALID: "Your session is no longer valid. Please sign in again.",
  REFRESH_TOKEN_MISSING: "Please sign in to continue.",
  REFRESH_TOKEN_REUSE_DETECTED:
    "Your session was invalidated for security. Please sign in again.",
  CONFLICT: "This account detail is already in use. Try signing in instead.",
  VALIDATION_ERROR: "Please check your details and try again.",
  RATE_LIMIT_EXCEEDED: "Too many attempts. Please wait a moment and try again.",
  AUTH_RATE_LIMIT: "Too many attempts. Please wait a moment and try again.",
  LOGIN_RATE_LIMIT: "Too many sign-in attempts. Please wait and try again.",
  PASSWORD_RESET_RATE_LIMIT: "Too many reset requests. Please wait and try again.",
  OTP_RATE_LIMIT: "Too many OTP attempts. Please wait and try again.",
  OTP_REQUEST_RATE_LIMIT: "Too many code requests. Please wait and try again.",
  OTP_VERIFY_RATE_LIMIT: "Too many code verification attempts. Please wait and try again.",
  OTP_LOGIN_RATE_LIMIT: "Too many OTP login attempts. Please wait and try again.",
  INTERNAL_ERROR: "Something went wrong on our side. Please try again.",
};

const AUTH_CONTEXT_CODE_MESSAGES: Record<AuthErrorContext, Record<string, string>> = {
  login: {
    UNAUTHORIZED: "Incorrect email or password.",
  },
  register: {
    CONFLICT: "An account with these details already exists. Try signing in.",
  },
  oauth: {
    UNAUTHORIZED: "We couldn't complete sign-in. Please try again.",
    CONFLICT: "This Google account is already linked to another profile.",
    OAUTH_STATE_INVALID: "We couldn't complete sign-in. Please try again.",
    OAUTH_STATE_ALREADY_USED: "This sign-in request has already been used. Please try again.",
    OAUTH_STATE_EXPIRED: "This sign-in request has expired. Please try again.",
  },
  verifyEmail: {},
  resendVerification: {},
  verifyPhoneSendOtp: {},
  verifyPhoneOtp: {},
  loginOtpRequest: {},
  loginOtpVerify: {},
  requestPasswordReset: {},
  resetPassword: {
    UNAUTHORIZED: "This reset link is no longer valid. Request a new one.",
  },
  generic: {},
};

export function getErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && code.length > 0 ? code : undefined;
}

export function getAuthErrorText(
  error: unknown,
  context: AuthErrorContext = "generic"
): string {
  const code = getErrorCode(error);
  if (!code) return AUTH_ERROR_FALLBACKS[context];
  return (
    AUTH_CONTEXT_CODE_MESSAGES[context][code] ??
    AUTH_CODE_MESSAGES[code] ??
    AUTH_ERROR_FALLBACKS[context]
  );
}

export function getErrorMessage(error: unknown, fallback = "Something went wrong"): string {
  if (!error) return fallback;
  const maybeError = error as { message?: string; details?: unknown };
  if (typeof maybeError.message === "string" && maybeError.message.length > 0) {
    return maybeError.message;
  }
  return fallback;
}
