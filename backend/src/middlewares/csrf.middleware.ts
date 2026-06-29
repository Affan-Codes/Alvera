import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../constants/auth.constants.js';
import { AppError } from '../utils/errors.js';
import {
  ACCESS_TOKEN_COOKIE_NAME,
  REFRESH_TOKEN_COOKIE_NAME,
} from '../utils/authCookies.js';

const CSRF_TOKEN_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function issueCsrfToken(res: Response): void {
  const csrfToken = crypto.randomBytes(32).toString('hex');
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: CSRF_TOKEN_MAX_AGE_MS,
    signed: false,
  });
}

export function clearCsrfToken(res: Response): void {
  res.clearCookie(CSRF_COOKIE_NAME, {
    path: '/',
    sameSite: 'strict',
    secure: env.NODE_ENV === 'production',
  });
}

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }

  const hasSession =
    typeof req.signedCookies?.[ACCESS_TOKEN_COOKIE_NAME] === 'string' ||
    typeof req.signedCookies?.[REFRESH_TOKEN_COOKIE_NAME] === 'string';
  if (!hasSession) {
    next();
    return;
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerValue = req.headers[CSRF_HEADER_NAME];
  const headerToken = Array.isArray(headerValue) ? headerValue[0] : headerValue;

  if (typeof cookieToken !== 'string' || typeof headerToken !== 'string') {
    next(new AppError(401, 'CSRF_TOKEN_MISSING', 'CSRF token missing'));
    return;
  }

  let tokensMatch = false;
  try {
    tokensMatch = crypto.timingSafeEqual(
      Buffer.from(cookieToken),
      Buffer.from(headerToken)
    );
  } catch {
    // timingSafeEqual throws RangeError when buffer lengths differ
    tokensMatch = false;
  }

  if (!tokensMatch) {
    next(new AppError(401, 'CSRF_TOKEN_MISMATCH', 'CSRF token mismatch'));
    return;
  }

  next();
}
