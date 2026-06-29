import { randomUUID } from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { IdempotencyRecordModel } from '../models/idempotencyRecord.model.js';
import { SECURITY_HEADERS } from '../constants/security.constants.js';
import { hashString } from '../utils/crypto.js';
import { IdempotencyError, ValidationError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

function getRouteKey(req: Request): string {
  return `${req.method}:${req.baseUrl}${req.path}`;
}

function getRequestHash(req: Request): string {
  return hashString(JSON.stringify(req.body ?? {}));
}

function getUserScope(req: Request): string {
  return req.user?.userId ?? 'anonymous';
}

export async function requireIdempotency(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const key = req.header(SECURITY_HEADERS.IDEMPOTENCY_KEY)?.trim();
    if (!key) {
      throw new ValidationError('Idempotency-Key header is required');
    }

    const route = getRouteKey(req);
    const requestHash = getRequestHash(req);
    const userId = getUserScope(req);

    const expiresAt = new Date(Date.now() + env.IDEMPOTENCY_RECORD_TTL_SECONDS * 1000);

    const myNonce = randomUUID();

    const record = await IdempotencyRecordModel.findOneAndUpdate(
      { key, route, userId },
      {
        $setOnInsert: {
          key,
          route,
          userId,
          requestHash,
          nonce: myNonce,
          status: 'PROCESSING',
          expiresAt,
        },
      },
      { new: true, upsert: true }
    );

    const isFirstCaller = record.nonce === myNonce;

    if (!isFirstCaller) {
      if (record.requestHash !== requestHash) {
        throw new IdempotencyError(
          'Idempotency key has already been used with a different payload'
        );
      }

      if (record.status === 'PROCESSING') {
        throw new IdempotencyError('Another request with this key is in progress');
      }

      if (
        record.status === 'COMPLETED' &&
        record.responseSnapshot &&
        record.responseStatusCode
      ) {
        res.status(record.responseStatusCode).json(record.responseSnapshot);
        return;
      }
    }

    req.idempotency = {
      key,
      route,
      userId,
      requestHash,
      recordId: String(record._id),
    };

    res.on('finish', () => {
      const idContext = req.idempotency;
      if (!idContext) return;

      const responsePayload = res.locals.responsePayload as unknown;
      const responseStatusCode = res.locals.responseStatusCode as number | undefined;

      if (responseStatusCode && responsePayload && responseStatusCode < 500) {
        void IdempotencyRecordModel.findByIdAndUpdate(idContext.recordId, {
          $set: {
            status: 'COMPLETED',
            responseSnapshot: responsePayload,
            responseStatusCode,
          },
        });
      } else {
        void IdempotencyRecordModel.findByIdAndUpdate(idContext.recordId, {
          $set: {
            status: 'FAILED',
          },
        });
      }
    });

    next();
  } catch (error) {
    logger.warn('Idempotency middleware rejected request', {
      path: req.originalUrl,
      method: req.method,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    next(error);
  }
}
