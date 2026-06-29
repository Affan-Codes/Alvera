import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { ForbiddenError } from '../utils/errors.js';
import {
  extractOriginFromHeaders,
  getAllowedOrigins,
  isAllowedOrigin,
} from '../utils/origins.js';

const allowedOrigins = getAllowedOrigins(
  env.CORS_ORIGIN,
  env.CORS_EXTRA_ORIGINS
);

export function enforceSameOrigin(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const requestOrigin = extractOriginFromHeaders(
    req.header('Origin'),
    req.header('Referer')
  );

  if (requestOrigin && !isAllowedOrigin(requestOrigin, allowedOrigins)) {
    next(new ForbiddenError('Cross-site request rejected'));
    return;
  }

  next();
}
