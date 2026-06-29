import type { AuthUser } from "@/types";
import { ROUTES } from "@/utils/constants";

function isSafeInternalRoute(route: string | null | undefined): route is string {
  return Boolean(route && route.startsWith("/") && !route.startsWith("//"));
}

const BLOCKED_POST_AUTH_ROUTES = new Set<string>([
  ROUTES.login,
  ROUTES.loginOtp,
  ROUTES.register,
  ROUTES.requestPasswordReset,
  ROUTES.requestPasswordResetConfirmation,
  ROUTES.resetPassword,
  ROUTES.resetPasswordResult,
  ROUTES.verifyEmail,
  ROUTES.verifyEmailPending,
  ROUTES.verifyPhone,
  ROUTES.verifyAccount,
  ROUTES.oauthGoogleCallback,
]);

function stripQueryAndHash(route: string): string {
  return route.split("#")[0].split("?")[0];
}

function isAllowedPostAuthRoute(route: string | null | undefined): route is string {
  if (!isSafeInternalRoute(route)) return false;
  return !BLOCKED_POST_AUTH_ROUTES.has(stripQueryAndHash(route));
}

export function resolvePostAuthRoute(
  user: AuthUser | null | undefined,
  intendedRoute?: string | null
): string {
  if (!user) return ROUTES.login;
  if (!user.isEmailVerified && !user.isPhoneVerified) return ROUTES.verifyAccount;
  return isAllowedPostAuthRoute(intendedRoute) ? intendedRoute : ROUTES.home;
}

export function resolvePostAuth(
  user: AuthUser | null | undefined,
  intendedRoute?: string | null
): string {
  return resolvePostAuthRoute(user, intendedRoute);
}
