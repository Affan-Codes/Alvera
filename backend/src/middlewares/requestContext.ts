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
  // Ensure `req.query` is a plain, mutable object to avoid read-only getter issues
  try {
    Object.defineProperty(req, 'query', {
      value: { ...(req.query as Record<string, unknown>) },
      writable: true,
      configurable: true,
    });
  } catch {
    // If unable to redefine, leave as-is and rely on validate middleware fallback
  }
  next();
}
