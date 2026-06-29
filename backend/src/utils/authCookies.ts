import type { Response } from 'express';
import { env } from '../config/env.js';
import type { TokenPair } from './jwt.js';

export const ACCESS_TOKEN_COOKIE_NAME = 'aaysha_access';
export const REFRESH_TOKEN_COOKIE_NAME = 'aaysha_refresh';

function isProduction(): boolean {
  return env.NODE_ENV === 'production';
}

function getRefreshCookiePath(): string {
  return `/api/${env.API_VERSION}/auth`;
}

function getBaseCookieOptions(path: string) {
  return {
    httpOnly: true,
    secure: isProduction(),
    sameSite: 'strict' as const,
    path,
  };
}

export function setAuthCookies(res: Response, tokens: TokenPair): void {
  res.cookie(ACCESS_TOKEN_COOKIE_NAME, tokens.accessToken, {
    ...getBaseCookieOptions('/'),
    maxAge: env.JWT_ACCESS_EXPIRES_IN_SECONDS * 1000,
    signed: true,
  });

  res.cookie(REFRESH_TOKEN_COOKIE_NAME, tokens.refreshToken, {
    ...getBaseCookieOptions(getRefreshCookiePath()),
    maxAge: env.JWT_REFRESH_EXPIRES_IN_SECONDS * 1000,
    signed: true,
  });
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_TOKEN_COOKIE_NAME, {
    ...getBaseCookieOptions('/'),
    maxAge: 0,
  });
  res.clearCookie(REFRESH_TOKEN_COOKIE_NAME, {
    ...getBaseCookieOptions(getRefreshCookiePath()),
    maxAge: 0,
  });
}
