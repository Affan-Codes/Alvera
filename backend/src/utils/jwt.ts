import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { JwtAccessPayload, JwtRefreshPayload } from '../types/auth.types.js';
import { AppError } from './errors.js';
import { secureRandomHex } from './crypto.js';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  refreshJti: string;
}

type TokenSubjectPayload = Omit<JwtRefreshPayload, 'type' | 'jti'>;

export function issueAccessToken(
  payload: Omit<JwtAccessPayload, 'type'>
): string {
  const tokenPayload: JwtAccessPayload = {
    ...payload,
    type: 'ACCESS',
  };
  return jwt.sign(tokenPayload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN_SECONDS,
  });
}

export function issueRefreshToken(
  payload: TokenSubjectPayload,
  options?: { jti?: string }
): {
  token: string;
  jti: string;
} {
  const jti = options?.jti ?? secureRandomHex(16);
  const tokenPayload: JwtRefreshPayload = {
    ...payload,
    type: 'REFRESH',
    jti,
  };
  const token = jwt.sign(tokenPayload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN_SECONDS,
  });
  return { token, jti };
}

export function issueTokenPair(
  payload: TokenSubjectPayload,
  options?: {
    overrideRefreshJti?: string;
    accessOverrides?: Partial<Omit<JwtAccessPayload, 'type'>>;
  }
): TokenPair {
  const refreshData = options?.overrideRefreshJti
    ? issueRefreshToken(payload, { jti: options.overrideRefreshJti })
    : issueRefreshToken(payload);
  const accessToken = issueAccessToken({
    ...payload,
    sessionJti: refreshData.jti,
    ...(options?.accessOverrides ?? {}),
  });
  return {
    accessToken,
    refreshToken: refreshData.token,
    refreshJti: refreshData.jti,
  };
}

export function verifyAccessToken(token: string): JwtAccessPayload {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtAccessPayload;
    if (payload.type !== 'ACCESS') {
      throw new AppError(401, 'ACCESS_TOKEN_INVALID_TYPE', 'Invalid access token type');
    }
    return payload;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError(401, 'ACCESS_TOKEN_EXPIRED', 'Access token expired');
    }
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(401, 'ACCESS_TOKEN_INVALID', 'Invalid access token');
  }
}

export function verifyRefreshToken(token: string): JwtRefreshPayload {
  try {
    const payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as JwtRefreshPayload;
    if (payload.type !== 'REFRESH') {
      throw new AppError(401, 'REFRESH_TOKEN_INVALID_TYPE', 'Invalid refresh token type');
    }
    return payload;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh token expired');
    }
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(401, 'REFRESH_TOKEN_INVALID', 'Invalid refresh token');
  }
}
