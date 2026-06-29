export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:5000/api/v1";

export const REQUEST_TIMEOUT_MS = Number(import.meta.env.VITE_API_TIMEOUT ?? 15000);

export const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID ?? "";

export const ROUTES = {
  home: "/",
  productDetail: "/products/:productSlug",
  admin: "/admin",
  login: "/login",
  loginOtp: "/login/otp",
  register: "/register",
  requestPasswordReset: "/request-password-reset",
  requestPasswordResetLegacy: "/forgot-password",
  requestPasswordResetConfirmation: "/request-password-reset/confirmation",
  resetPassword: "/reset-password",
  resetPasswordResult: "/reset-password/result",
  cart: "/cart",
  checkout: "/checkout",
  orders: "/orders",
  orderConfirmation: "/orders/confirmation",
  profile: "/profile",
  verifyEmail: "/verify-email",
  verifyEmailPending: "/verify-email/pending",
  verifyPhone: "/verify-phone",
  verifyAccount: "/verify-account",
  oauthGoogleCallback: "/auth/google/callback",
} as const;

export const AUTH_EXPIRED_EVENT = "aaysha-collections:auth-expired";
