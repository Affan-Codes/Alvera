import type { Response } from 'express';

interface ErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

interface SuccessEnvelope<T> {
  success: true;
  data: T;
  meta?: Record<string, string | number | boolean>;
}

interface ErrorEnvelope {
  success: false;
  error: ErrorPayload;
  meta?: Record<string, string | number | boolean>;
}

function setResponseSnapshot(
  res: Response,
  statusCode: number,
  payload: SuccessEnvelope<unknown> | ErrorEnvelope
): void {
  res.locals.responseStatusCode = statusCode;
  res.locals.responsePayload = payload;
}

export class ApiResponse {
  static success<T>(
    res: Response,
    data: T,
    statusCode = 200,
    meta?: Record<string, string | number | boolean>
  ): Response {
    const payload: SuccessEnvelope<T> = {
      success: true,
      data,
      ...(meta ? { meta } : {}),
    };
    setResponseSnapshot(res, statusCode, payload);
    return res.status(statusCode).json(payload);
  }

  static error(
    res: Response,
    error: ErrorPayload,
    statusCode = 500,
    meta?: Record<string, string | number | boolean>
  ): Response {
    const payload: ErrorEnvelope = {
      success: false,
      error,
      ...(meta ? { meta } : {}),
    };
    setResponseSnapshot(res, statusCode, payload);
    return res.status(statusCode).json(payload);
  }
}
