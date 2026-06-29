import type { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { verifyAccessToken } from '../utils/jwt.js';
import { AppError, UnauthorizedError } from '../utils/errors.js';
import { UserModel } from '../models/user.model.js';
import { ACCESS_TOKEN_COOKIE_NAME } from '../utils/authCookies.js';

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tokenValue = req.signedCookies?.[ACCESS_TOKEN_COOKIE_NAME];
    const token = typeof tokenValue === 'string' ? tokenValue : null;
    if (!token) {
      throw new AppError(401, 'ACCESS_TOKEN_MISSING', 'Access token missing');
    }

    const payload = verifyAccessToken(token);
    if (!Types.ObjectId.isValid(payload.userId)) {
      throw new AppError(401, 'ACCESS_TOKEN_INVALID', 'Invalid access token');
    }
    if (!payload.sessionJti) {
      throw new AppError(401, 'ACCESS_TOKEN_INVALID', 'Invalid access token');
    }

    const user = await UserModel.findById(payload.userId)
      .select('_id email fullName role isEmailVerified isPhoneVerified phone status sessionVersion')
      .lean();

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedError('User is not active');
    }

    if (payload.sessionVersion !== user.sessionVersion) {
      throw new AppError(401, 'SESSION_REVOKED', 'Session has been revoked');
    }

    const baseUser = {
      userId: String(user._id),
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      isPhoneVerified: user.isPhoneVerified,
      phone: user.phone ?? null,
      sessionVersion: user.sessionVersion,
      sessionJti: payload.sessionJti,
    };

    req.user = payload.adminSubRole
      ? { ...baseUser, adminSubRole: payload.adminSubRole }
      : baseUser;

    next();
  } catch (error) {
    next(error);
  }
}
