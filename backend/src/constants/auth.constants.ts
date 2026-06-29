export const USER_ROLES = {
  CUSTOMER: 'CUSTOMER',
  ADMIN: 'ADMIN',
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const TOKEN_TYPES = {
  ACCESS: 'ACCESS',
  REFRESH: 'REFRESH',
} as const;

export const OTP_PURPOSE = {
  PHONE_VERIFY: 'PHONE_VERIFY',
  LOGIN: 'LOGIN',
} as const;

export type OtpPurpose = (typeof OTP_PURPOSE)[keyof typeof OTP_PURPOSE];

export const CSRF_COOKIE_NAME = 'csrf_token' as const;
export const CSRF_HEADER_NAME = 'x-csrf-token' as const;
