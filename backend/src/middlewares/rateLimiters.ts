import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import type { Request } from "express";
import { ApiResponse } from "../utils/apiResponse.js";

function keyGenerator(req: Request): string {
  return req.ip || req.socket.remoteAddress || "unknown";
}

function principalKeyGenerator(req: Request): string {
  const ip = keyGenerator(req);
  const emailRaw =
    typeof req.body?.email === "string"
      ? req.body.email.toLowerCase().trim()
      : "";
  const phoneRaw =
    typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  const principal = emailRaw || phoneRaw || "anonymous";
  return `${ip}:${principal}`;
}

function authenticatedPrincipalKeyGenerator(req: Request): string {
  const ip = keyGenerator(req);
  const userId = req.user?.userId?.trim();
  if (userId) {
    return `${ip}:${userId}`;
  }

  return principalKeyGenerator(req);
}

function buildLimiter(
  windowMs: number,
  max: number,
  code: string,
  message: string,
) {
  return buildLimiterWithKey(windowMs, max, code, message, keyGenerator);
}

function buildLimiterWithKey(
  windowMs: number,
  max: number,
  code: string,
  message: string,
  keyFactory: (req: Request) => string,
) {
  const wrappedKeyGenerator = (req: Request) => {
    try {
      const key = keyFactory(req) ?? "unknown";
      if (typeof key !== "string") return String(key);
      const idx = key.indexOf(":");
      if (idx === -1) return ipKeyGenerator(key);
      const ipPart = key.slice(0, idx);
      const rest = key.slice(idx + 1);
      const safeIp = ipKeyGenerator(ipPart);
      return `${safeIp}:${rest}`;
    } catch {
      return "unknown";
    }
  };

  return rateLimit({
    windowMs,
    max,
    keyGenerator: wrappedKeyGenerator,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      ApiResponse.error(res, { code, message }, 429);
    },
  });
}

export const authLimiter = buildLimiter(
  15 * 60 * 1000,
  20,
  "AUTH_RATE_LIMIT",
  "Too many authentication attempts",
);

export const oauthCallbackLimiter = buildLimiter(
  10 * 60 * 1000,
  5,
  "OAUTH_CALLBACK_RATE_LIMIT",
  "Too many OAuth callback attempts",
);

export const loginLimiter = buildLimiterWithKey(
  15 * 60 * 1000,
  10,
  "LOGIN_RATE_LIMIT",
  "Too many login attempts",
  principalKeyGenerator,
);

export const refreshLimiter = buildLimiter(
  15 * 60 * 1000,
  30,
  "REFRESH_RATE_LIMIT",
  "Too many refresh attempts",
);

export const logoutLimiter = buildLimiter(
  15 * 60 * 1000,
  10,
  "LOGOUT_RATE_LIMIT",
  "Too many logout attempts",
);

export const resetLimiter = buildLimiterWithKey(
  15 * 60 * 1000,
  6,
  "PASSWORD_RESET_RATE_LIMIT",
  "Too many password reset attempts",
  principalKeyGenerator,
);

export const otpLimiter = buildLimiterWithKey(
  15 * 60 * 1000,
  10,
  "OTP_RATE_LIMIT",
  "Too many OTP attempts",
  principalKeyGenerator,
);

export const otpRequestLimiter = buildLimiterWithKey(
  15 * 60 * 1000,
  5,
  "OTP_REQUEST_RATE_LIMIT",
  "Too many OTP requests",
  principalKeyGenerator,
);

export const otpVerifyLimiter = buildLimiterWithKey(
  15 * 60 * 1000,
  10,
  "OTP_VERIFY_RATE_LIMIT",
  "Too many OTP verification attempts",
  principalKeyGenerator,
);

export const otpLoginLimiter = buildLimiterWithKey(
  15 * 60 * 1000,
  10,
  "OTP_LOGIN_RATE_LIMIT",
  "Too many OTP login attempts",
  principalKeyGenerator,
);

export const avatarSignatureLimiter = buildLimiterWithKey(
  5 * 60 * 1000,
  20,
  "AVATAR_SIGNATURE_RATE_LIMIT",
  "Too many avatar upload signature requests",
  authenticatedPrincipalKeyGenerator,
);

export const adminLimiter = buildLimiter(
  10 * 60 * 1000,
  60,
  "ADMIN_RATE_LIMIT",
  "Too many admin requests",
);

export const adminProductMutationLimiter = buildLimiterWithKey(
  10 * 60 * 1000,
  25,
  "ADMIN_PRODUCT_MUTATION_RATE_LIMIT",
  "Too many admin product mutation requests",
  authenticatedPrincipalKeyGenerator,
);

export const adminInventoryAdjustmentLimiter = buildLimiterWithKey(
  10 * 60 * 1000,
  40,
  "ADMIN_INVENTORY_ADJUSTMENT_RATE_LIMIT",
  "Too many admin inventory adjustment requests",
  authenticatedPrincipalKeyGenerator,
);

export const adminImageSignatureLimiter = buildLimiterWithKey(
  5 * 60 * 1000,
  15,
  "ADMIN_IMAGE_SIGNATURE_RATE_LIMIT",
  "Too many admin image signature requests",
  authenticatedPrincipalKeyGenerator,
);

export const webhookLimiter = buildLimiter(
  1 * 60 * 1000,
  120,
  "WEBHOOK_RATE_LIMIT",
  "Too many webhook requests",
);

export const addressMutationLimiter = buildLimiterWithKey(
  60 * 1000,
  30,
  "ADDRESS_MUTATION_RATE_LIMIT",
  "Too many address requests",
  authenticatedPrincipalKeyGenerator,
);

export const cartValidationLimiter = buildLimiter(
  60 * 1000,
  60,
  "CART_VALIDATION_RATE_LIMIT",
  "Too many cart validation requests",
);

export const couponValidationLimiter = buildLimiterWithKey(
  60 * 1000,
  20,
  "COUPON_VALIDATION_RATE_LIMIT",
  "Too many coupon validation requests",
  authenticatedPrincipalKeyGenerator,
);

export const orderCreationLimiter = buildLimiterWithKey(
  10 * 60 * 1000,
  5,
  "ORDER_CREATION_RATE_LIMIT",
  "Too many order creation attempts",
  authenticatedPrincipalKeyGenerator,
);
