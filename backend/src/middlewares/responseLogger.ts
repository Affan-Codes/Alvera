import type { NextFunction, Request, Response } from 'express';
import { logger } from '../utils/logger.js';
import { sanitizeForLogs } from '../utils/sanitize.js';

export function responseLogger(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  res.on('finish', () => {
    const durationMs = req.requestStartTime
      ? Date.now() - req.requestStartTime
      : undefined;

    logger.info('Request completed', {
      correlationId: req.correlationId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs,
      userId: req.user?.userId,
      responseBody:
        res.statusCode >= 400
          ? sanitizeForLogs(res.locals.responsePayload)
          : undefined,
    });
  });

  next();
}
