import type { Request, Response } from 'express';
import { ApiResponse } from '../utils/apiResponse.js';

export function notFoundHandler(req: Request, res: Response): void {
  ApiResponse.error(
    res,
    {
      code: 'NOT_FOUND',
      message: `Route not found: ${req.method} ${req.originalUrl}`,
    },
    404
  );
}
