import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import mongoose from 'mongoose';
import { ApiResponse } from '../utils/apiResponse.js';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (error instanceof ZodError) {
    ApiResponse.error(
      res,
      {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
      400
    );
    return;
  }

  if (error instanceof AppError) {
    ApiResponse.error(
      res,
      {
        code: error.code,
        message: error.message,
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
      error.statusCode
    );
    return;
  }

  if (error instanceof mongoose.Error.ValidationError) {
    ApiResponse.error(
      res,
      {
        code: 'VALIDATION_ERROR',
        message: error.message,
      },
      400
    );
    return;
  }

  if (error instanceof mongoose.Error.CastError) {
    ApiResponse.error(
      res,
      {
        code: 'INVALID_IDENTIFIER',
        message: 'Invalid resource identifier',
      },
      400
    );
    return;
  }

  if (typeof error === 'object' && error !== null && 'code' in error) {
    const mongoCode = (error as { code?: number }).code;
    if (mongoCode === 11000) {
      ApiResponse.error(
        res,
        {
          code: 'CONFLICT',
          message: 'Unique constraint violation',
        },
        409
      );
      return;
    }
  }

  logger.error('Unhandled server error', {
    correlationId: req.correlationId,
    path: req.originalUrl,
    method: req.method,
    error: error instanceof Error ? error.message : 'Unknown error',
  });

  ApiResponse.error(
    res,
    {
      code: 'INTERNAL_ERROR',
      message: 'Unexpected server error',
    },
    500,
    {
      requestId: req.correlationId ?? 'unknown',
    }
  );
}
