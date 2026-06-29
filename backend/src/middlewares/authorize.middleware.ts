import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../constants/auth.constants.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

export function authorize(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new ForbiddenError('Insufficient permissions'));
      return;
    }
    next();
  };
}
