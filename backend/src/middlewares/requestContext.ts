import { randomUUID } from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { SECURITY_HEADERS } from '../constants/security.constants.js';

export function requestContext(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const correlationId =
    (req.header(SECURITY_HEADERS.CORRELATION_ID) ?? '').trim() || randomUUID();

  req.correlationId = correlationId;
  req.requestStartTime = Date.now();
  res.setHeader(SECURITY_HEADERS.CORRELATION_ID, correlationId);
  next();
}
