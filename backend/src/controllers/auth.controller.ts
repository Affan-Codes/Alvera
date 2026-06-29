import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { clearCsrfToken, issueCsrfToken } from '../middlewares/csrf.middleware.js';
import { sendPhoneVerificationOtp, verifyPhoneOtp } from '../services/otp.service.js';
import {
  consumeOAuthState,
  createOAuthState,
  login,
  loginWithGoogleCode,
  loginWithOtp,
  logout,
  logoutAll,
  logoutBySessionJti,
  refresh,
  register,
  requestLoginOtp,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  setPassword,
  verifyEmail,
  verifyLoginOtp,
} from '../services/auth.service.js';
import { AdminProfileModel } from '../models/adminProfile.model.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { buildFrontendOAuthCallbackUrl } from '../utils/frontendUrls.js';
import { logger } from '../utils/logger.js';
import { AppError, ConflictError, UnauthorizedError } from '../utils/errors.js';
import {
  ACCESS_TOKEN_COOKIE_NAME,
  REFRESH_TOKEN_COOKIE_NAME,
  clearAuthCookies,
  setAuthCookies,
} from '../utils/authCookies.js';
import { verifyAccessToken } from '../utils/jwt.js';
import type {
  LoginInput,
  LoginOtpInput,
  RegisterInput,
  RequestLoginOtpInput,
  RequestPasswordResetInput,
  ResendVerificationInput,
  ResetPasswordInput,
  SetPasswordInput,
  SendOtpInput,
  VerifyEmailInput,
  VerifyLoginOtpInput,
  VerifyOtpInput,
} from '../validators/auth.validator.js';

function getSingleQueryParam(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  if (Array.isArray(value) && typeof value[0] === 'string') {
    const trimmed = value[0].trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  return null;
}

function mapProviderErrorToCode(providerError: string): string {
  switch (providerError) {
    case 'access_denied':
      return 'access_denied';
    case 'unauthorized_client':
      return 'unauthorized_client';
    case 'invalid_scope':
      return 'invalid_scope';
    case 'server_error':
      return 'provider_error';
    case 'temporarily_unavailable':
      return 'provider_unavailable';
    default:
      return 'provider_error';
  }
}

function mapApplicationErrorToCode(error: unknown): string {
  if (error instanceof ConflictError) {
    return 'account_exists';
  }

  if (error instanceof AppError) {
    if (error.code === 'OAUTH_STATE_EXPIRED') {
      return 'state_expired';
    }
    if (error.code === 'OAUTH_STATE_ALREADY_USED') {
      return 'state_used';
    }
    if (error.code === 'OAUTH_STATE_INVALID') {
      return 'state_invalid';
    }
  }

  if (error instanceof UnauthorizedError) {
    const message = error.message.toLowerCase();
    if (message.includes('email') && message.includes('verified')) {
      return 'email_not_verified';
    }
    if (
      message.includes('token') ||
      message.includes('exchange') ||
      message.includes('failed')
    ) {
      return 'provider_error';
    }
  }

  return 'internal_error';
}

function getErrorConstructorName(error: unknown): string {
  if (error instanceof Error && error.constructor?.name) {
    return error.constructor.name;
  }

  if (typeof error === 'object' && error !== null) {
    const constructorValue = (error as { constructor?: { name?: unknown } }).constructor;
    if (constructorValue && typeof constructorValue.name === 'string') {
      return constructorValue.name;
    }
  }

  return typeof error;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === 'string') {
    return error;
  }

  return 'Unknown error';
}

function logGoogleCallbackError(error: unknown): void {
  logger.error('Google OAuth callback failed', {
    operation: 'oauth.googleCallback',
    'error.message': getErrorMessage(error),
    'error.constructor.name': getErrorConstructorName(error),
  });
}

function buildGoogleErrorRedirectUrl(errorCode: string): string {
  const baseUrl = env.FRONTEND_URL.replace(/\/$/, '');
  return `${baseUrl}/auth/google/error?error=${encodeURIComponent(errorCode)}`;
}

export const registerController = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as RegisterInput;
  const result = await register(body.fullName, body.email, body.password);
  ApiResponse.success(res, result);
});

export const loginController = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as LoginInput;
  const result = await login(body.email, body.password);
  setAuthCookies(res, result.tokens);
  issueCsrfToken(res);
  ApiResponse.success(res, { user: result.user });
});

export const refreshController = asyncHandler(async (req: Request, res: Response) => {
  const refreshCookie = req.signedCookies?.[REFRESH_TOKEN_COOKIE_NAME];
  const refreshToken = typeof refreshCookie === 'string' ? refreshCookie : null;
  if (!refreshToken) {
    throw new AppError(401, 'REFRESH_TOKEN_MISSING', 'Refresh token is required');
  }

  try {
    const tokens = await refresh(refreshToken);
    setAuthCookies(res, tokens);
    issueCsrfToken(res);
    ApiResponse.success(res, { message: 'Session refreshed' });
  } catch (error) {
    clearAuthCookies(res);
    throw error;
  }
});

export const logoutController = asyncHandler(async (req: Request, res: Response) => {
  const accessCookie = req.signedCookies?.[ACCESS_TOKEN_COOKIE_NAME];
  const accessToken = typeof accessCookie === 'string' ? accessCookie : null;
  if (accessToken) {
    try {
      const accessPayload = verifyAccessToken(accessToken);
      await logoutBySessionJti(accessPayload.userId, accessPayload.sessionJti);
    } catch {
      // Best-effort revoke; continue with cookie clearing.
    }
  }

  const refreshCookie = req.signedCookies?.[REFRESH_TOKEN_COOKIE_NAME];
  const refreshToken = typeof refreshCookie === 'string' ? refreshCookie : null;
  if (refreshToken) {
    await logout(refreshToken);
  }
  clearAuthCookies(res);
  clearCsrfToken(res);
  ApiResponse.success(res, { message: 'Logged out' });
});

export const logoutAllController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new UnauthorizedError('Authentication required');
  await logoutAll(req.user.userId);
  clearAuthCookies(res);
  clearCsrfToken(res);
  ApiResponse.success(res, { message: 'Logged out from all sessions' });
});

export const verifyEmailController = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as VerifyEmailInput;
  await verifyEmail(body.token);
  ApiResponse.success(res, { message: 'Email verified' });
});

export const meController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new UnauthorizedError('Authentication required');

  const adminProfile =
    req.user.role === 'ADMIN'
      ? await AdminProfileModel.findOne({ userId: req.user.userId })
          .select('subRole')
          .lean()
      : null;

  ApiResponse.success(res, {
    user: {
      id: req.user.userId,
      email: req.user.email,
      fullName: req.user.fullName,
      role: req.user.role,
      isEmailVerified: req.user.isEmailVerified,
      isPhoneVerified: req.user.isPhoneVerified,
      phone: req.user.phone,
      adminSubRole: adminProfile?.subRole ?? null,
    },
  });
});

export const sendPhoneOtpController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new UnauthorizedError('Authentication required');
  const body = req.body as SendOtpInput;
  await sendPhoneVerificationOtp(req.user.userId, body.phone);
  ApiResponse.success(res, { message: 'OTP sent' });
});

export const verifyPhoneOtpController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new UnauthorizedError('Authentication required');
  const body = req.body as VerifyOtpInput;
  await verifyPhoneOtp(req.user.userId, body.phone, body.otp);
  ApiResponse.success(res, { message: 'Phone verified' });
});

export const requestPasswordResetController = asyncHandler(
  async (req: Request, res: Response) => {
    const body = req.body as RequestPasswordResetInput;
    await requestPasswordReset(body.email);
    ApiResponse.success(res, {
      message: 'If the account exists, a password reset link has been sent',
    });
  }
);

export const resendVerificationController = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as ResendVerificationInput;
  const result = await resendVerification(body.email);
  ApiResponse.success(res, result);
});

export const resetPasswordController = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as ResetPasswordInput;
  await resetPassword(body.token, body.newPassword);
  ApiResponse.success(res, { message: 'Password reset successful' });
});

export const setPasswordController = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new UnauthorizedError('Authentication required');
  const body = req.body as SetPasswordInput;
  await setPassword(req.user.userId, body.newPassword);
  ApiResponse.success(res, { message: 'Password set successfully' });
});

export const requestLoginOtpController = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as RequestLoginOtpInput;
  await requestLoginOtp(body.phone);
  ApiResponse.success(res, {
    message: 'If the account exists, an OTP has been sent',
  });
});

export const verifyLoginOtpController = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as VerifyLoginOtpInput;
  const result = await verifyLoginOtp(body.phone, body.otp);
  ApiResponse.success(res, result);
});

export const loginOtpController = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as LoginOtpInput;
  const result = await loginWithOtp(body.phone, body.loginToken);
  setAuthCookies(res, result.tokens);
  issueCsrfToken(res);
  ApiResponse.success(res, { user: result.user });
});

export const googleInitController = asyncHandler(async (req: Request, res: Response) => {
  const nextPath = getSingleQueryParam(req.query.next);
  const authUrl = await createOAuthState(nextPath);
  res.redirect(302, authUrl);
});

export const googleCallbackGetController = asyncHandler(async (req: Request, res: Response) => {
  const providerError = getSingleQueryParam(req.query.error);
  if (providerError) {
    const errorCode = mapProviderErrorToCode(providerError);
    logGoogleCallbackError(new Error(`OAuth provider error: ${providerError}`));
    res.redirect(302, buildGoogleErrorRedirectUrl(errorCode));
    return;
  }

  const code = getSingleQueryParam(req.query.code);
  const state = getSingleQueryParam(req.query.state);

  if (!code || !state) {
    logGoogleCallbackError(new AppError(400, 'OAUTH_CALLBACK_INVALID', 'Missing OAuth code or state'));
    res.redirect(302, buildGoogleErrorRedirectUrl('invalid_request'));
    return;
  }

  try {
    const oauthState = await consumeOAuthState(state);
    const result = await loginWithGoogleCode(code, oauthState.codeVerifier);
    setAuthCookies(res, result.tokens);
    issueCsrfToken(res);

    const redirectUrl = buildFrontendOAuthCallbackUrl(oauthState.redirectPath);
    res.redirect(302, redirectUrl);
  } catch (error) {
    const errorCode = mapApplicationErrorToCode(error);
    logGoogleCallbackError(error);
    res.redirect(302, buildGoogleErrorRedirectUrl(errorCode));
  }
});
