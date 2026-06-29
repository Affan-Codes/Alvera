import type { NextFunction, Request, Response } from 'express';
import {
  type AdminPermission,
  PERMISSION_MAP,
  type AdminSubRole,
} from '../constants/rbac.constants.js';
import { AdminProfileModel } from '../models/adminProfile.model.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

export function requirePermission(permission: AdminPermission) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        next(new UnauthorizedError('Authentication required'));
        return;
      }

      if (req.user.adminSubRole) {
        const allowed = new Set(PERMISSION_MAP[req.user.adminSubRole]);
        if (!allowed.has(permission)) {
          next(new ForbiddenError(`Missing permission: ${permission}`));
          return;
        }

        req.adminSubRole = req.user.adminSubRole;
        next();
        return;
      }

      const profile = await AdminProfileModel.findOne({ userId: req.user.userId }).lean();
      if (!profile) {
        next(new ForbiddenError('No admin profile found'));
        return;
      }

      const subRole = profile.subRole as AdminSubRole;
      const allowed = new Set(PERMISSION_MAP[subRole]);
      if (!allowed.has(permission)) {
        next(new ForbiddenError(`Missing permission: ${permission}`));
        return;
      }

      req.adminSubRole = subRole;
      next();
    } catch (error) {
      next(error);
    }
  };
}
