import type { NextFunction, Request, Response } from 'express';
import { logger } from '../utils/logger.js';
import { sanitizeForLogs } from '../utils/sanitize.js';

function redactedPath(url: string): string {
  const qIndex = url.indexOf('?');
  return qIndex === -1 ? url : url.slice(0, qIndex);
}

export function requestLogger(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  logger.info('Incoming request', {
    correlationId: req.correlationId,
    method: req.method,
    path: redactedPath(req.originalUrl),
    query: sanitizeForLogs(req.query),
    body: sanitizeForLogs(req.body),
    userId: req.user?.userId,
    ip: req.ip,
  });
  next();
}
